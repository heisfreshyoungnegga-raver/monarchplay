import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ok, toErrorResponse } from "@/lib/http";
import { downlineUserIds } from "@/lib/downline";

/**
 * GET /api/admin/attention — attention-first counts for the admin
 * Overview, one call instead of four. Counts are the calling admin's
 * own downline only. Fraud counts come from a live computation over
 * the downline's last 7 days (payouts vs deposits) — never stored.
 */
export async function GET(req: Request) {
  try {
    const user = await requireRole("admin", "owner");
    const currency = new URL(req.url).searchParams.get("currency") ?? user.currency ?? "GHS";
    const ids = await downlineUserIds(user.role === "owner" ? null : user.id);
    const userWhere = ids ? { userId: { in: ids } } : {};
    const [pending, held, awaitingOwner, kycPending, ticketsOpen, ticketsAnswered] = await Promise.all([
      prisma.withdrawal.count({ where: { ...userWhere, status: "pending", fiatCurrency: currency } }),
      prisma.withdrawal.count({ where: { ...userWhere, status: "held", fiatCurrency: currency } }),
      prisma.withdrawal.count({ where: { ...userWhere, status: "admin_approved", fiatCurrency: currency } }),
      prisma.kycSubmission.count({ where: { ...userWhere, status: "pending" } }),
      prisma.ticket.count({ where: { ...(ids ? { userId: { in: ids } } : {}), status: "open" } }),
      prisma.ticket.count({ where: { ...(ids ? { userId: { in: ids } } : {}), status: "answered" } }),
    ]);
    // Fraud heuristic (live): downline players whose cash payouts
    // exceeded deposits by 3x in the last 7 days = high, 1.5x = medium.
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const results = await prisma.gameResult.findMany({
      where: { ...(ids ? { userId: { in: ids } } : {}), currency: "cash", createdAt: { gte: since } },
      select: { userId: true, stake: true, payout: true },
    });
    const deposits = await prisma.depositEvent.findMany({
      where: { ...(ids ? { userId: { in: ids } } : {}), createdAt: { gte: since } },
      select: { userId: true, amount: true },
    });
    const byUser = new Map<string, { profit: number; deposited: number }>();
    for (const r of results) {
      const e = byUser.get(r.userId) ?? { profit: 0, deposited: 0 };
      e.profit += Number(r.payout) - Number(r.stake);
      byUser.set(r.userId, e);
    }
    for (const d of deposits) {
      const e = byUser.get(d.userId) ?? { profit: 0, deposited: 0 };
      e.deposited += Number(d.amount);
      byUser.set(d.userId, e);
    }
    let high = 0, medium = 0;
    for (const { profit, deposited } of byUser.values()) {
      if (profit > 0 && deposited > 0 && profit > deposited * 3) high++;
      else if (profit > 0 && deposited > 0 && profit > deposited * 1.5) medium++;
    }
    return ok({
      withdrawals: { pending, held, awaitingOwner, actionable: pending + held },
      kycPending,
      tickets: { open: ticketsOpen, answered: ticketsAnswered, needingAttention: ticketsOpen + ticketsAnswered },
      fraud: { high, medium },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
