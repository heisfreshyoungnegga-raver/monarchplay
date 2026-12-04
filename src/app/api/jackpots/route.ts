import { prisma } from "@/lib/prisma";
import { ok, toErrorResponse } from "@/lib/http";
import { dec } from "@/lib/money";

/** GET /api/jackpots — active jackpots with their current pots.
 * Pots start at the seed amount; contributions accrue from play. */
export async function GET() {
  try {
    const rows = await prisma.jackpot.findMany({
      where: { active: true }, orderBy: { createdAt: "desc" },
      include: { pot: { select: { pot: true } } },
    });
    return ok({
      jackpots: rows.map((j) => ({
        id: j.id, name: j.name, gameSlug: j.gameSlug,
        seedAmount: dec(j.seedAmount), contributionPct: dec(j.contributionPct),
        currentPot: dec(j.pot?.pot ?? j.seedAmount),
        createdAt: j.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
