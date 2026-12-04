import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ok, toErrorResponse } from "@/lib/http";
import { round2 } from "@/lib/money";
import { commissionForAdminDay } from "@/lib/commission";

/**
 * GET /api/owner/rollup — per-admin per-day commission rollup (last
 * 90 days with activity), newest first, + totals.
 */
export async function GET() {
  try {
    await requireRole("owner");
    const days: { date: string; adminId: string; adminName: string; deposits: number; totalAmount: number; totalCommission: number }[] = [];
    const admins = await prisma.user.findMany({ where: { role: "admin" }, select: { id: true, name: true } });
    for (let i = 0; i < 90; i++) {
      const d = new Date();
      d.setUTCDate(d.getUTCDate() - i);
      const date = d.toISOString().slice(0, 10);
      for (const a of admins) {
        const day = await commissionForAdminDay(a.id, date);
        if (day.deposits === 0) continue;
        days.push({ date, adminId: a.id, adminName: a.name, deposits: day.deposits, totalAmount: day.totalAmount, totalCommission: day.commission });
      }
    }
    return ok({
      days,
      totals: {
        deposits: days.reduce((s, d) => s + d.deposits, 0),
        totalAmount: round2(days.reduce((s, d) => s + d.totalAmount, 0)),
        totalCommission: round2(days.reduce((s, d) => s + d.totalCommission, 0)),
      },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
