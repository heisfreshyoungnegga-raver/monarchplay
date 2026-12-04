import { requireAuth } from "@/lib/auth";
import { ok, toErrorResponse } from "@/lib/http";
import { AuthError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { getGame } from "@/lib/games";
import { round2 } from "@/lib/money";

/**
 * GET /api/games/stats — per-game stats from the user's GameResults.
 * { stats: [{ game, played, wins, losses, streak, best }] }
 * - wins: payout > stake; losses: payout < stake (a push is neither).
 * - streak: current consecutive wins, counting back from the latest round.
 * - best: best single-round profit (payout − stake) in that game's currency.
 */
export async function GET() {
  try {
    const user = await requireAuth();
    const rows = await prisma.gameResult.findMany({
      where: { userId: user.id },
      select: { game: true, stake: true, payout: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    });

    const byGame = new Map<string, { played: number; wins: number; losses: number; streak: number; streakOpen: boolean; best: number }>();
    // Rows are newest-first, so the streak is counted in encounter order.
    for (const row of rows) {
      const stake = Number(row.stake);
      const payout = Number(row.payout);
      const profit = payout - stake;
      const isWin = payout > stake;
      const isLoss = payout < stake;
      let entry = byGame.get(row.game);
      if (!entry) {
        entry = { played: 0, wins: 0, losses: 0, streak: 0, streakOpen: true, best: Number.NEGATIVE_INFINITY };
        byGame.set(row.game, entry);
      }
      entry.played += 1;
      if (isWin) entry.wins += 1;
      if (isLoss) entry.losses += 1;
      // Streak: count consecutive wins from the newest round; the first
      // non-win closes it for good.
      if (entry.streakOpen) {
        if (isWin) entry.streak += 1;
        else entry.streakOpen = false;
      }
      if (profit > entry.best) entry.best = profit;
    }

    const stats = [...byGame.entries()]
      .map(([game, s]) => ({
        game,
        played: s.played,
        wins: s.wins,
        losses: s.losses,
        streak: s.streak,
        best: getGame(game)?.currency === "coins" ? Math.round(s.best) : round2(s.best),
      }))
      .sort((a, b) => b.played - a.played || a.game.localeCompare(b.game));

    return ok({ stats });
  } catch (err) {
    if (err instanceof AuthError) return toErrorResponse(err);
    return toErrorResponse(err);
  }
}
