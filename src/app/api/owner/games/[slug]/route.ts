import { Prisma } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { getGame } from "@/lib/games";
import { dec, round2 } from "@/lib/money";
import { PLAY_GATED_GAMES } from "@/lib/play";

/**
 * POST /api/owner/games/:slug — set one game's config: visible,
 * killed, minBet, maxBet, maxPayout, maxMultiplier, and (server-drawn
 * games only) winChancePct. winChancePct null = clear. A chance on a
 * game that is not server-drawn is rejected (400). Audit-logged.
 * 503 when the GameWinChance table is missing.
 */
export async function POST(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const user = await requireRole("owner");
    const { slug } = await ctx.params;
    const game = getGame(slug);
    if (!game) return fail("Unknown game", 404);
    const body = await readJson<{
      visible?: boolean; killed?: boolean; minBet?: number | null; maxBet?: number | null;
      maxPayout?: number | null; maxMultiplier?: number | null; winChancePct?: number | null;
    }>(req);
    if (!body) return fail("Invalid JSON body");
    const data: Record<string, unknown> = { updatedBy: user.id };
    for (const key of ["visible", "killed"] as const) if (body[key] !== undefined) data[key] = body[key];
    for (const key of ["minBet", "maxBet", "maxPayout", "maxMultiplier"] as const) {
      if (body[key] !== undefined) {
        const v = body[key];
        if (v !== null && (!Number.isFinite(Number(v)) || Number(v) < 0)) return fail(`${key} must be >= 0`, 400);
        data[key] = v === null ? null : round2(Number(v));
      }
    }
    if (body.winChancePct !== undefined) {
      if (body.winChancePct === null) {
        try { await prisma.gameWinChance.delete({ where: { slug } }); } catch { /* no row */ }
      } else {
        const chance = Number(body.winChancePct);
        if (!Number.isFinite(chance) || chance <= 0 || chance > 100) return fail("winChancePct must be > 0 and <= 100", 400);
        if (!PLAY_GATED_GAMES.has(slug)) return fail("Win chance can only be set on server-drawn games", 400);
        try {
          await prisma.gameWinChance.upsert({ where: { slug }, create: { slug, chancePct: chance }, update: { chancePct: chance } });
        } catch {
          return fail("GameWinChance table is not set up yet — run the migration first", 503);
        }
      }
    }
    const updated = await prisma.gameConfig.upsert({ where: { slug }, create: { slug, ...data } as Prisma.GameConfigCreateInput, update: data as Prisma.GameConfigUpdateInput });
    await prisma.auditLog.create({ data: { actorId: user.id, action: "game.economics", targetId: slug, detail: JSON.stringify(data).slice(0, 500) } });
    let winChancePct: number | null = null;
    try {
      const row = await prisma.gameWinChance.findUnique({ where: { slug } });
      winChancePct = row ? dec(row.chancePct) : null;
    } catch { winChancePct = null; }
    return ok({
      slug, visible: updated.visible, killed: updated.killed,
      minBet: updated.minBet != null ? dec(updated.minBet) : null,
      maxBet: updated.maxBet != null ? dec(updated.maxBet) : null,
      maxPayout: updated.maxPayout != null ? dec(updated.maxPayout) : null,
      maxMultiplier: updated.maxMultiplier != null ? dec(updated.maxMultiplier) : game.maxMultiplier,
      winChancePct,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
