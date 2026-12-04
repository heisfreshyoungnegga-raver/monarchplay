import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { dec, round2 } from "@/lib/money";

/**
 * POST /api/owner/promotions/:id/cashback — MANUAL owner action:
 * pay cashback for {date}. There is no cron infra, so cashback is
 * never automatic. For each player with a net cash loss that day
 * (stakes − payouts > 0), credit percent% of the loss, capped at cap,
 * once per player per promotion per day. Writes PromotionGrant +
 * BalanceAdjustment (kind "promo") + AuditLog per grant.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireRole("owner");
    const { id } = await ctx.params;
    const body = await readJson<{ date?: string }>(req);
    const day = body?.date ?? new Date().toISOString().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return fail("date must be YYYY-MM-DD", 400);
    const promo = await prisma.promotion.findUnique({ where: { id } });
    if (!promo || promo.type !== "cashback") return fail("Cashback promotion not found", 404);
    if (!promo.active) return fail("Promotion is not active", 400);
    const start = new Date(`${day}T00:00:00.000Z`);
    const end = new Date(`${day}T23:59:59.999Z`);
    const results = await prisma.gameResult.findMany({
      where: { currency: "cash", createdAt: { gte: start, lte: end } },
      select: { userId: true, stake: true, payout: true },
    });
    const lossByUser = new Map<string, number>();
    for (const r of results) {
      lossByUser.set(r.userId, round2((lossByUser.get(r.userId) ?? 0) + dec(r.stake) - dec(r.payout)));
    }
    const percent = dec(promo.percent);
    const cap = promo.cap != null ? dec(promo.cap) : null;
    let paid = 0;
    let total = 0;
    for (const [userId, loss] of lossByUser) {
      if (loss <= 0) continue;
      const existing = await prisma.promotionGrant.findFirst({ where: { promotionId: id, userId, day } });
      if (existing) continue;
      const amount = cap != null ? Math.min(round2((loss * percent) / 100), cap) : round2((loss * percent) / 100);
      if (amount <= 0) continue;
      await prisma.$transaction(async (tx) => {
        await tx.promotionGrant.create({ data: { promotionId: id, userId, amount, wallet: "cash", day } });
        await tx.user.update({ where: { id: userId }, data: { cashBalance: { increment: amount } } });
        await tx.balanceAdjustment.create({ data: { userId, adminId: user.id, wallet: "cash", direction: "credit", amount, reason: `Cashback ${promo.name} for ${day}`, kind: "promo" } });
        await tx.auditLog.create({ data: { actorId: user.id, action: "promotion.cashback", targetId: userId, detail: `${promo.name} ${day}: GH₵ ${amount.toFixed(2)}` } });
      });
      paid++;
      total = round2(total + amount);
    }
    return ok({ ok: true, promotionId: id, day, playersPaid: paid, totalPaid: total });
  } catch (err) {
    return toErrorResponse(err);
  }
}
