import { requireRole } from "@/lib/auth";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { AuthError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { dec, toDecimal } from "@/lib/money";
import { syncMatchFromFeed } from "@/lib/sports";

/**
 * POST /api/admin/matches/:id — the Admin Matches tab contract (see
 * src/app/admin/page.tsx + DESIGN.md).
 * Body: { action: "feature" | "unfeature" | "hide" | "kill" | "odds",
 *         odds?: { home, draw, away } }.
 * The snapshot row is created from the live ESPN feed when it does not
 * exist yet. Hiding/killing removes the match from the public feed;
 * odds overrides replace the feed odds until cleared. The owner route
 * POST /api/owner/sports/matches is the same control with the field
 * form of the same update.
 * Response: { message, match } — the admin page reads d.message.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireRole("admin", "owner");
    const { id } = await ctx.params;
    const body = await readJson<{ action?: string; odds?: { home?: number; draw?: number; away?: number } }>(req);
    if (!body) return fail("Invalid JSON body");
    const action = body.action;
    if (!["feature", "unfeature", "hide", "kill", "odds"].includes(action ?? "")) {
      return fail("action must be feature, unfeature, hide, kill or odds");
    }
    let row = await syncMatchFromFeed(id);
    if (!row) row = await prisma.sportMatch.findUnique({ where: { id } });
    if (!row) return fail("Match not found in the feed", 404);

    const data: {
      featured?: boolean;
      hidden?: boolean;
      killed?: boolean;
      overrideHomeOdd?: unknown;
      overrideDrawOdd?: unknown;
      overrideAwayOdd?: unknown;
    } = {};
    let message = "";
    if (action === "feature") { data.featured = true; message = "Match featured."; }
    if (action === "unfeature") { data.featured = false; message = "Match unfeatured."; }
    if (action === "hide") { data.hidden = true; message = "Match hidden."; }
    if (action === "kill") { data.killed = true; message = "Match killed."; }
    if (action === "odds") {
      const o = body.odds ?? {};
      const vals = [o.home, o.draw, o.away];
      if (vals.some((v) => v === undefined || !Number.isFinite(Number(v)) || Number(v) <= 1)) {
        return fail("odds must be { home, draw, away }, each > 1");
      }
      data.overrideHomeOdd = Number(o.home);
      data.overrideDrawOdd = Number(o.draw);
      data.overrideAwayOdd = Number(o.away);
      message = "Odds saved.";
    }

    const updated = await prisma.sportMatch.update({
      where: { id: row.id },
      data: {
        ...(data.featured !== undefined ? { featured: data.featured } : {}),
        ...(data.hidden !== undefined ? { hidden: data.hidden } : {}),
        ...(data.killed !== undefined ? { killed: data.killed } : {}),
        ...(data.overrideHomeOdd !== undefined ? { overrideHomeOdd: toDecimal(data.overrideHomeOdd as number) } : {}),
        ...(data.overrideDrawOdd !== undefined ? { overrideDrawOdd: toDecimal(data.overrideDrawOdd as number) } : {}),
        ...(data.overrideAwayOdd !== undefined ? { overrideAwayOdd: toDecimal(data.overrideAwayOdd as number) } : {}),
      },
    });
    await prisma.auditLog.create({
      data: { actorId: user.id, action: "sports.match.manage", targetId: row.id, detail: JSON.stringify({ action, odds: body.odds ?? null }) },
    }).catch(() => {});
    return ok({
      message,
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
