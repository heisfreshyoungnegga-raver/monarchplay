import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ok, toErrorResponse } from "@/lib/http";
import { dec } from "@/lib/money";

/** GET /api/promotions — live promotions visible to me (targeted to
 * my admin's downline, or everyone). No invented amounts — only rows
 * the owner created. */
export async function GET() {
  try {
    const user = await requireAuth();
    const now = new Date();
    const rows = await prisma.promotion.findMany({
      where: {
        active: true, startAt: { lte: now },
        AND: [
          { OR: [{ endAt: null }, { endAt: { gte: now } }] },
          user.referredByAdminId ? { OR: [{ targetAdminId: null }, { targetAdminId: user.referredByAdminId }] } : { targetAdminId: null },
        ],
      },
      orderBy: { startAt: "desc" },
    });
    return ok({
      promotions: rows.map((p) => ({
        id: p.id, name: p.name, type: p.type, percent: dec(p.percent),
        cap: p.cap != null ? dec(p.cap) : null, coinAmount: p.coinAmount,
        trigger: p.trigger, startAt: p.startAt.toISOString(), endAt: p.endAt?.toISOString() ?? null,
      })),
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
