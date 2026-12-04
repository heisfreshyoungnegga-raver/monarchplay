import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ok, toErrorResponse } from "@/lib/http";
import { ALL_GAMES } from "@/lib/games";
import { dec } from "@/lib/money";

/**
 * GET /api/owner/games — owner-only game list with per-game config
 * overrides + win chances (the dial is NEVER sent to the public
 * /api/games/config) + the play-gated set + global kill.
 */
export async function GET() {
  try {
    await requireRole("owner");
    const [configs, chances, settings] = await Promise.all([
      prisma.gameConfig.findMany(),
      prisma.gameWinChance.findMany(),
      prisma.platformSettings.findUnique({ where: { id: "global" } }),
    ]);
    const cfgMap = new Map(configs.map((c) => [c.slug, c]));
    const chanceMap = new Map(chances.map((c) => [c.slug, dec(c.chancePct)]));
    return ok({
      games: ALL_GAMES.map((g) => {
        const c = cfgMap.get(g.slug);
        return {
          slug: g.slug, name: g.name, currency: g.currency, maxMultiplier: g.maxMultiplier,
          visible: c?.visible ?? true, killed: c?.killed ?? false,
          minBet: c?.minBet != null ? dec(c.minBet) : null,
          maxBet: c?.maxBet != null ? dec(c.maxBet) : null,
          maxPayout: c?.maxPayout != null ? dec(c.maxPayout) : null,
          maxMultiplierOverride: c?.maxMultiplier != null ? dec(c.maxMultiplier) : null,
          winChancePct: chanceMap.get(g.slug) ?? null,
        };
      }),
      winChances: Object.fromEntries(chanceMap),
      playGated: ["royale-roulette"],
      globalKill: settings?.globalKill ?? false,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
