import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ok, toErrorResponse } from "@/lib/http";

/** GET /api/rewards — daily claim state, streak, XP/level, achievements. */
export async function GET() {
  try {
    const user = await requireAuth();
    const today = new Date().toISOString().slice(0, 10);
    const claims = await prisma.dailyClaim.findMany({ where: { userId: user.id }, orderBy: { claimedDate: "desc" }, take: 2 });
    const simClaimedToday = claims.some((c) => c.type === "sim" && c.claimedDate === today);
    const coinsClaimedToday = claims.some((c) => c.type === "coins" && c.claimedDate === today);
    const streakDay = claims.length > 0 ? claims[0].streakDay : 0;
    const unlocked = await prisma.achievement.findMany({ where: { userId: user.id }, select: { key: true } });
    const unlockedSet = new Set(unlocked.map((a) => a.key));
    const played = await prisma.gameResult.count({ where: { userId: user.id } });
    const wins = await prisma.gameResult.count({ where: { userId: user.id, payout: { gt: 0 } } });
    // Streak: consecutive winning rounds is not tracked per-round; use
    // total wins as the progress for the 3-win streak (honest label).
    const defs = [
      { key: "first-win", name: "First Win", target: 1, progress: Math.min(wins, 1) },
      { key: "streak-3", name: "3 Wins", target: 3, progress: Math.min(wins, 3) },
      { key: "games-10", name: "10 Games Played", target: 10, progress: Math.min(played, 10) },
      { key: "first-cashout", name: "First Cash-Out", target: 1, progress: 0 },
    ];
    const cashouts = await prisma.withdrawal.count({ where: { userId: user.id, status: "approved" } });
    defs[3].progress = Math.min(cashouts, 1);
    return ok({
      simClaimedToday,
      coinsClaimedToday,
      streakDay,
      xp: user.xp,
      level: user.level,
      achievements: defs.map((d) => ({ ...d, unlocked: unlockedSet.has(d.key) })),
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
