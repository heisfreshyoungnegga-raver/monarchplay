import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ok, toErrorResponse } from "@/lib/http";
import { dec, round2, todayStr } from "@/lib/money";
import { dayRange } from "@/lib/downline";
import { commissionForAdminDay } from "@/lib/commission";

/** GET /api/admin/commission?date=YYYY-MM-DD (default today) — that
 * day's deposits for this admin + totals + the rule in force. */
export async function GET(req: Request) {
  try {
    const user = await requireRole("admin", "owner");
    const date = new URL(req.url).searchParams.get("date") ?? todayStr();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return ok({ error: "date must be YYYY-MM-DD" }, 400);
    const { start, end } = dayRange(date);
    const rows = await prisma.depositEvent.findMany({
      where: { adminId: user.id, createdAt: { gte: start, lte: end } },
      orderBy: { createdAt: "desc" },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
    const day = await commissionForAdminDay(user.id, date);
    return ok({
      date,
      model: day.model,
      rate: day.rate,
      base: day.base,
      deposits: rows.map((d) => ({
        id: d.id,
        userId: d.userId,
        userName: d.user.name,
        userContact: d.user.email,
        amount: dec(d.amount),
        method: d.method,
        pctInForce: dec(d.pctInForce),
        commission: dec(d.commission),
        time: d.createdAt.toISOString(),
      })),
      totals: {
        deposits: rows.length,
        totalAmount: round2(rows.reduce((s, r) => s + dec(r.amount), 0)),
        totalCommission: day.commission,
      },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
