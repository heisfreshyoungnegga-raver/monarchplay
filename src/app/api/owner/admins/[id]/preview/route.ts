import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, toErrorResponse } from "@/lib/http";
import { dec, round2, todayStr } from "@/lib/money";
import { commissionForAdminDay, legacyCommissionAllTime } from "@/lib/commission";
import { dayRange } from "@/lib/downline";

/** GET /api/owner/admins/:id/preview — the same payload as
 * GET /api/admin/overview, for that admin. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireRole("owner");
    const { id } = await ctx.params;
    const admin = await prisma.user.findUnique({ where: { id }, select: { id: true, name: true, email: true, commissionPct: true, active: true, role: true } });
    if (!admin || admin.role !== "admin") return fail("Admin not found", 404);
    const codes = await prisma.referralCode.findMany({ where: { adminId: id }, orderBy: { createdAt: "desc" } });
    const referredUsers = await prisma.user.findMany({
      where: { referredByAdminId: id },
      select: { id: true, name: true, email: true, phone: true, referralCodeUsed: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    });
    const redemptions = await prisma.redemption.count({ where: { code: { adminId: id } } });
    const day = (offset: number) => {
      const d = new Date();
      d.setUTCDate(d.getUTCDate() - offset);
      return d.toISOString().slice(0, 10);
    };
    const sumDays = async (days: number) => {
      let total = 0;
      for (let i = 0; i < days; i++) total += (await commissionForAdminDay(id, day(i))).commission;
      return round2(total);
    };
    const [todayC, yesterdayC, last7d, last30d, allTime] = await Promise.all([
      commissionForAdminDay(id, todayStr()).then((c) => c.commission),
      commissionForAdminDay(id, day(1)).then((c) => c.commission),
      sumDays(7),
      sumDays(30),
      legacyCommissionAllTime(id),
    ]);
    const history: { date: string; deposits: number; totalAmount: number; totalCommission: number }[] = [];
    for (let i = 0; i < 30; i++) {
      const d = day(i);
      const { start, end } = dayRange(d);
      const rows = await prisma.depositEvent.findMany({ where: { adminId: id, createdAt: { gte: start, lte: end } }, select: { amount: true, commission: true } });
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
      admin: { id: admin.id, name: admin.name, email: admin.email, commissionPct: admin.commissionPct != null ? dec(admin.commissionPct) : null, active: admin.active },
      codes: codes.map((c) => ({ id: c.id, code: c.code, active: c.active, createdAt: c.createdAt.toISOString() })),
      referredUsers: referredUsers.map((u) => ({ ...u, createdAt: u.createdAt.toISOString() })),
      coinsGiven: redemptions * 5,
      redemptions,
      commission: { today: todayC, yesterday: yesterdayC, last7d, last30d, allTime },
      history,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
