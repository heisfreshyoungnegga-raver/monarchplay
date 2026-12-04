import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ok, toErrorResponse } from "@/lib/http";
import { dec, round2, todayStr } from "@/lib/money";
import { commissionForAdminDay, legacyCommissionAllTime } from "@/lib/commission";
import { dayRange } from "@/lib/downline";

/** GET /api/admin/overview — the admin's own codes, referred users,
 * coins given, redemptions, and commission (today / yesterday / 7d /
 * 30d / all time) + daily history. Owner preview uses the same shape
 * via /api/owner/admins/:id/preview. */
export async function GET() {
  try {
    const user = await requireRole("admin", "owner");
    const adminId = user.id;
    const codes = await prisma.referralCode.findMany({ where: { adminId }, orderBy: { createdAt: "desc" } });
    const referredUsers = await prisma.user.findMany({
      where: { referredByAdminId: adminId },
      select: { id: true, name: true, email: true, phone: true, referralCodeUsed: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    });
    const redemptions = await prisma.redemption.count({ where: { code: { adminId } } });
    const coinsGiven = redemptions * 5;
    const today = todayStr();
    const day = (offset: number) => {
      const d = new Date();
      d.setUTCDate(d.getUTCDate() - offset);
      return d.toISOString().slice(0, 10);
    };
    const sumDays = async (days: number) => {
      let total = 0;
      for (let i = 0; i < days; i++) total += (await commissionForAdminDay(adminId, day(i))).commission;
      return round2(total);
    };
    const [todayC, yesterdayC, last7d, last30d, allTime] = await Promise.all([
      commissionForAdminDay(adminId, today).then((c) => c.commission),
      commissionForAdminDay(adminId, day(1)).then((c) => c.commission),
      sumDays(7),
      sumDays(30),
      legacyCommissionAllTime(adminId),
    ]);
    // Daily history: last 30 days with deposits (legacy sums — the
    // frozen record of what each day paid).
    const history: { date: string; deposits: number; totalAmount: number; totalCommission: number }[] = [];
    for (let i = 0; i < 30; i++) {
      const d = day(i);
      const { start, end } = dayRange(d);
      const rows = await prisma.depositEvent.findMany({ where: { adminId, createdAt: { gte: start, lte: end } }, select: { amount: true, commission: true } });
      if (rows.length > 0) {
        history.push({
          date: d,
          deposits: rows.length,
          totalAmount: round2(rows.reduce((s, r) => s + dec(r.amount), 0)),
          totalCommission: round2(rows.reduce((s, r) => s + dec(r.commission), 0)),
        });
      }
    }
    return ok({
      admin: { id: user.id, name: user.name, email: user.email, commissionPct: user.commissionPct != null ? dec(user.commissionPct) : null, active: user.active },
      codes: codes.map((c) => ({ id: c.id, code: c.code, active: c.active, createdAt: c.createdAt.toISOString() })),
      referredUsers: referredUsers.map((u) => ({ ...u, createdAt: u.createdAt.toISOString() })),
      coinsGiven,
      redemptions,
      commission: { today: todayC, yesterday: yesterdayC, last7d, last30d, allTime },
      history,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
