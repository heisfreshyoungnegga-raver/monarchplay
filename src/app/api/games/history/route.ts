import { prisma } from "@/lib/prisma";
import { ok } from "@/lib/http";
import { getSessionUser } from "@/lib/auth";
import { dec } from "@/lib/money";

/**
 * GET /api/games/history — two shapes in one response (both real data):
 *   wins: the homepage live-wins feed — recent winning rounds across
 *     all players (payout > stake), newest first, max 20. An empty DB
 *     returns [], never invented wins.
 *   history: the signed-in user's own recent rounds, contract shape
 *     [{ id, game, currency, stake, payout, result, createdAt }]
 *     (?limit=, default 50). Signed out: [].
 */
export async function GET(req: Request) {
  try {
    const limit = Math.min(100, Math.max(1, parseInt(new URL(req.url).searchParams.get("limit") ?? "", 10) || 50));
    const [rows, me] = await Promise.all([
      prisma.gameResult.findMany({ orderBy: { createdAt: "desc" }, take: 20, include: { user: { select: { name: true } } } }),
      getSessionUser().catch(() => null),
    ]);
    const wins = rows
      .filter((r) => Number(r.payout) > Number(r.stake))
      .map((r) => ({ name: r.user.name.split(" ")[0], amount: Number(r.payout), game: r.game }));
    let history: { id: string; game: string; currency: string; stake: number; payout: number; result: unknown; createdAt: string }[] = [];
    if (me) {
      const mine = await prisma.gameResult.findMany({
        where: { userId: me.id },
        orderBy: { createdAt: "desc" },
        take: limit,
      });
      history = mine.map((r) => ({
        id: r.id,
        game: r.game,
        currency: r.currency,
        stake: dec(r.stake),
        payout: dec(r.payout),
        result: r.result ?? {},
        createdAt: r.createdAt.toISOString(),
      }));
    }
    return ok({ wins, history });
  } catch {
    return ok({ wins: [], history: [] });
  }
}
