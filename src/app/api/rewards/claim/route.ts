import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { dec } from "@/lib/money";

/**
 * POST /api/rewards/claim — { type: "sim" | "coins" }, once per day
 * EACH (409 on repeat). sim: +100 SIM; coins: +5 coins; +10 XP.
 * Streak counts consecutive claim days; claiming the second type on
 * the same day keeps the streak (does not increment it).
 */
export async function POST(req: Request) {
  try {
    const user = await requireAuth();
    const body = await readJson<{ type?: string }>(req);
    const type = body?.type;
    if (type !== "sim" && type !== "coins") return fail('type must be "sim" or "coins"', 400);
    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const existing = await prisma.dailyClaim.findUnique({ where: { userId_type_claimedDate: { userId: user.id, type, claimedDate: today } } });
    if (existing) return fail(`You already claimed your ${type === "sim" ? "SIM" : "coins"} reward today`, 409);
    const lastClaim = await prisma.dailyClaim.findFirst({ where: { userId: user.id }, orderBy: { claimedDate: "desc" } });
    const streakDay = lastClaim && (lastClaim.claimedDate === today || lastClaim.claimedDate === yesterday) ? lastClaim.streakDay + (lastClaim.claimedDate === today ? 0 : 1) : 1;
    const result = await prisma.$transaction(async (tx) => {
      await tx.dailyClaim.create({ data: { userId: user.id, type, claimedDate: today, streakDay } });
      const updated = await tx.user.update({
        where: { id: user.id },
        data: {
          ...(type === "sim" ? { simBalance: dec(user.simBalance) + 100 } : { coins: { increment: 5 } }),
          xp: { increment: 10 },
        },
        select: { cashBalance: true, coins: true, simBalance: true, xp: true, level: true },
      });
      const newLevel = Math.floor(updated.xp / 100) + 1;
      if (newLevel !== updated.level) await tx.user.update({ where: { id: user.id }, data: { level: newLevel } });
      return { ...updated, level: newLevel };
    });
    const claimedBothToday = type === "sim"
      ? !!(await prisma.dailyClaim.findUnique({ where: { userId_type_claimedDate: { userId: user.id, type: "coins", claimedDate: today } } }))
      : !!(await prisma.dailyClaim.findUnique({ where: { userId_type_claimedDate: { userId: user.id, type: "sim", claimedDate: today } } }));
    return ok({
      type,
      streakDay,
      claimedBothToday,
      cash: dec(result.cashBalance),
      coins: result.coins,
      sim: dec(result.simBalance),
      xp: result.xp,
      level: result.level,
    }, 201);
  } catch (err) {
    return toErrorResponse(err);
  }
}
