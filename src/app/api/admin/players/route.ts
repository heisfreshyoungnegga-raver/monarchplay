import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ok, toErrorResponse } from "@/lib/http";
import { dec } from "@/lib/money";

/** GET /api/admin/players — my downline, newest first, with balances
 * and lifetime deposits. Owner sees everyone. */
export async function GET() {
  try {
    const user = await requireRole("admin", "owner");
    const where = user.role === "admin" ? { referredByAdminId: user.id } : { role: "user" as const };
    const players = await prisma.user.findMany({ where, orderBy: { createdAt: "desc" }, take: 200 });
    const deposits = await prisma.depositEvent.groupBy({
      by: ["userId"],
      where: { userId: { in: players.map((p) => p.id) } },
      _sum: { amount: true },
      _count: { _all: true },
    });
    const sums = new Map(deposits.map((d) => [d.userId, { total: dec(d._sum.amount), count: d._count._all }]));
    return ok({
      players: players.map((p) => ({
        id: p.id, name: p.name, email: p.email, phone: p.phone,
        cash: dec(p.cashBalance), coins: p.coins, level: p.level, xp: p.xp,
        active: p.active, blockedAt: p.blockedAt?.toISOString() ?? null,
        referralCodeUsed: p.referralCodeUsed,
        joinedAt: p.createdAt.toISOString(),
        deposits: sums.get(p.id)?.count ?? 0,
        totalDeposited: sums.get(p.id)?.total ?? 0,
      })),
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
