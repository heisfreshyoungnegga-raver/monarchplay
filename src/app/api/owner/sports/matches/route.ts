import { requireRole } from "@/lib/auth";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { AuthError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { dec, toDecimal } from "@/lib/money";
import { syncMatchFromFeed } from "@/lib/sports";

/**
 * GET /api/owner/sports/matches — managed matches (rows that exist in
 * the snapshot table: bet on, or touched by the owner). ?status=&q=&limit=.
 * The public feed stays pure ESPN; management lives here.
 */
export async function GET(req: Request) {
  try {
    await requireRole("owner");
    const params = new URL(req.url).searchParams;
    const status = params.get("status");
    const q = params.get("q");
    const limit = Math.min(200, Math.max(1, parseInt(params.get("limit") ?? "", 10) || 50));
    const rows = await prisma.sportMatch.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(q
          ? { OR: [{ homeTeam: { contains: q, mode: "insensitive" } }, { awayTeam: { contains: q, mode: "insensitive" } }, { league: { contains: q, mode: "insensitive" } }] }
          : {}),
      },
      include: { _count: { select: { legs: true } } },
      orderBy: { kickoffAt: "desc" },
      take: limit,
    });
    return ok({
      matches: rows.map((m) => ({
        id: m.id,
        league: m.league,
        homeTeam: m.homeTeam,
        awayTeam: m.awayTeam,
        kickoffAt: m.kickoffAt.toISOString(),
        status: m.status,
        scoreHome: m.scoreHome,
        scoreAway: m.scoreAway,
        homeOdd: dec(m.homeOdd),
        drawOdd: dec(m.drawOdd),
        awayOdd: dec(m.awayOdd),
        bookmaker: m.bookmaker,
        featured: m.featured,
        hidden: m.hidden,
        killed: m.killed,
        overrideHomeOdd: m.overrideHomeOdd ? dec(m.overrideHomeOdd) : null,
        overrideDrawOdd: m.overrideDrawOdd ? dec(m.overrideDrawOdd) : null,
        overrideAwayOdd: m.overrideAwayOdd ? dec(m.overrideAwayOdd) : null,
        legs: m._count.legs,
        updatedAt: m.updatedAt.toISOString(),
      })),
    });
  } catch (err) {
    if (err instanceof AuthError) return toErrorResponse(err);
    return toErrorResponse(err);
  }
}

/**
 * POST /api/owner/sports/matches — manage one match.
 * { matchId, featured?, hidden?, killed?,
 *   overrideHomeOdd?, overrideDrawOdd?, overrideAwayOdd? (null clears) }
 * The snapshot row is created from the live feed when it does not exist
 * yet. { matchId, action: "sync" } refreshes score/status from the feed.
 */
export async function POST(req: Request) {
  try {
    const user = await requireRole("owner");
    const body = await readJson<{
      matchId?: string;
      action?: string;
      featured?: boolean;
      hidden?: boolean;
      killed?: boolean;
      overrideHomeOdd?: number | null;
      overrideDrawOdd?: number | null;
      overrideAwayOdd?: number | null;
    }>(req);
    if (!body) return fail("Invalid JSON body");
    if (!body.matchId) return fail("matchId is required");
    let row = await syncMatchFromFeed(body.matchId);
    if (!row) {
      row = await prisma.sportMatch.findUnique({ where: { id: body.matchId } });
    }
    if (!row) return fail("Match not found in the feed", 404);
    if (body.action === "sync") {
      return ok({ match: { id: row.id, status: row.status, scoreHome: row.scoreHome, scoreAway: row.scoreAway } });
    }
    const data: {
      featured?: boolean;
      hidden?: boolean;
      killed?: boolean;
      overrideHomeOdd?: number | null;
      overrideDrawOdd?: number | null;
      overrideAwayOdd?: number | null;
    } = {};
    if (body.featured !== undefined) data.featured = !!body.featured;
    if (body.hidden !== undefined) data.hidden = !!body.hidden;
    if (body.killed !== undefined) data.killed = !!body.killed;
    for (const key of ["overrideHomeOdd", "overrideDrawOdd", "overrideAwayOdd"] as const) {
      if (body[key] !== undefined) {
        if (body[key] === null) data[key] = null;
        else {
          const v = Number(body[key]);
          if (!Number.isFinite(v) || v <= 1) return fail(`${key} must be > 1 (or null to clear)`);
          data[key] = v;
        }
      }
    }
    if (Object.keys(data).length === 0) return fail("Nothing to update", 400);
    const updated = await prisma.sportMatch.update({
      where: { id: row.id },
      data: {
        ...(data.featured !== undefined ? { featured: data.featured } : {}),
        ...(data.hidden !== undefined ? { hidden: data.hidden } : {}),
        ...(data.killed !== undefined ? { killed: data.killed } : {}),
        ...(data.overrideHomeOdd !== undefined ? { overrideHomeOdd: data.overrideHomeOdd === null ? null : toDecimal(data.overrideHomeOdd) } : {}),
        ...(data.overrideDrawOdd !== undefined ? { overrideDrawOdd: data.overrideDrawOdd === null ? null : toDecimal(data.overrideDrawOdd) } : {}),
        ...(data.overrideAwayOdd !== undefined ? { overrideAwayOdd: data.overrideAwayOdd === null ? null : toDecimal(data.overrideAwayOdd) } : {}),
      },
    });
    await prisma.auditLog.create({
      data: { actorId: user.id, action: "sports.match.manage", targetId: row.id, detail: JSON.stringify(data) },
    }).catch(() => {});
    return ok({
      match: {
        id: updated.id,
        league: updated.league,
        homeTeam: updated.homeTeam,
        awayTeam: updated.awayTeam,
        kickoffAt: updated.kickoffAt.toISOString(),
        status: updated.status,
        homeOdd: dec(updated.homeOdd),
        drawOdd: dec(updated.drawOdd),
        awayOdd: dec(updated.awayOdd),
        featured: updated.featured,
        hidden: updated.hidden,
        killed: updated.killed,
        overrideHomeOdd: updated.overrideHomeOdd ? dec(updated.overrideHomeOdd) : null,
        overrideDrawOdd: updated.overrideDrawOdd ? dec(updated.overrideDrawOdd) : null,
        overrideAwayOdd: updated.overrideAwayOdd ? dec(updated.overrideAwayOdd) : null,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) return toErrorResponse(err);
    if (err instanceof Error) return fail(err.message, 400);
    return toErrorResponse(err);
  }
}
