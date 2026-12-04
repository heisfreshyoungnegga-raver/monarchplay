import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ok, toErrorResponse } from "@/lib/http";
import { dec, round2, todayStr } from "@/lib/money";
import { dayRange } from "@/lib/downline";
import { commissionForAdminDay } from "@/lib/commission";

/**
 * GET /api/owner/commission?adminId=&date=YYYY-MM-DD — with adminId:
 * that admin's day detail (+ admin). Without: all admins that day.
 */
export async function GET(req: Request) {
  try {
    await requireRole("owner");
    const params = new URL(req.url).searchParams;
    const date = params.get("date") ?? todayStr();
    const adminId = params.get("adminId") ?? undefined;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return ok({ error: "date must be YYYY-MM-DD" }, 400);
    const { start, end } = dayRange(date);
    const where = { createdAt: { gte: start, lte: end }, ...(adminId ? { adminId } : { adminId: { not: null } }) };
    const rows = await prisma.depositEvent.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: { user: { select: { id: true, name: true, email: true } }, admin: { select: { id: true, name: true } } },
    });
    const byAdmin = new Map<string, { admin: { id: string; name: string } | null; deposits: typeof rows; totalAmount: number; totalCommission: number }>();
    for (const r of rows) {
      const key = r.adminId ?? "none";
      const e = byAdmin.get(key) ?? { admin: r.admin, deposits: [], totalAmount: 0, totalCommission: 0 };
      e.deposits.push(r);
      e.totalAmount = round2(e.totalAmount + dec(r.amount));
      byAdmin.set(key, e);
    }
    const admins = await Promise.all([...byAdmin.values()].map(async (e) => {
      const day = e.admin ? await commissionForAdminDay(e.admin.id, date) : null;
      return {
        admin: e.admin,
        model: day?.model ?? "legacy",
        rate: day?.rate ?? 0,
        deposits: e.deposits.map((d) => ({
          id: d.id, userId: d.userId, userName: d.user.name, userContact: d.user.email,
          amount: dec(d.amount), method: d.method, pctInForce: dec(d.pctInForce),
          commission: dec(d.commission), time: d.createdAt.toISOString(),
        })),
        totalAmount: e.totalAmount,
        totalCommission: day?.commission ?? round2(e.deposits.reduce((s, d) => s + dec(d.commission), 0)),
      };
    }));
    const totals = {
      deposits: rows.length,
      totalAmount: round2(rows.reduce((s, r) => s + dec(r.amount), 0)),
      totalCommission: round2(admins.reduce((s, a) => s + a.totalCommission, 0)),
    };
    if (adminId) {
      const admin = await prisma.user.findUnique({ where: { id: adminId }, select: { id: true, name: true } });
      const one = admins[0];
      return ok({ date, admin, model: one?.model ?? "legacy", rate: one?.rate ?? 0, deposits: one?.deposits ?? [], totals: { deposits: one?.deposits.length ?? 0, totalAmount: one?.totalAmount ?? 0, totalCommission: one?.totalCommission ?? 0 } });
    }
    return ok({ date, admins, totals });
  } catch (err) {
    return toErrorResponse(err);
  }
}
