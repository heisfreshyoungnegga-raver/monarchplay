import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ok, toErrorResponse } from "@/lib/http";
import { dec, round2 } from "@/lib/money";
import { dayRange } from "@/lib/downline";
import { commissionForAdminDay } from "@/lib/commission";

/** GET /api/admin/commission/history — every active day, newest first. */
export async function GET() {
  try {
    const user = await requireRole("admin", "owner");
    const days: { date: string; deposits: number; totalAmount: number; totalCommission: number }[] = [];
    for (let i = 0; i < 90; i++) {
      const d = new Date();
      d.setUTCDate(d.getUTCDate() - i);
      const date = d.toISOString().slice(0, 10);
      const { start, end } = dayRange(date);
      const rows = await prisma.depositEvent.findMany({ where: { adminId: user.id, createdAt: { gte: start, lte: end } }, select: { amount: true } });
      if (rows.length === 0) continue;
      const day = await commissionForAdminDay(user.id, date);
      days.push({
        date,
        deposits: rows.length,
        totalAmount: round2(rows.reduce((s, r) => s + dec(r.amount), 0)),
        totalCommission: day.commission,
      });
    }
    return ok({ days });
  } catch (err) {
    return toErrorResponse(err);
  }
}
