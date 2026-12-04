import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, toErrorResponse } from "@/lib/http";
import { dec, round2 } from "@/lib/money";

/**
 * GET /api/admin/users/:id — one player in my downline (owner: anyone).
 * Deposits + totals + coins given. 404 when out of scope.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireRole("admin", "owner");
    const { id } = await ctx.params;
    const target = await prisma.user.findUnique({
      where: { id },
      select: { id: true, name: true, email: true, phone: true, role: true, cashBalance: true, coins: true, createdAt: true, referralCodeUsed: true, referredByAdminId: true },
    });
    if (!target) return fail("Player not found", 404);
    if (user.role === "admin" && target.referredByAdminId !== user.id) return fail("That player is not in your downline", 404);
    const [deposits, redemptions] = await Promise.all([
      prisma.depositEvent.findMany({ where: { userId: id }, orderBy: { createdAt: "desc" } }),
      prisma.redemption.count({ where: { userId: id } }),
    ]);
    const referringAdmin = target.referredByAdminId
      ? await prisma.user.findUnique({ where: { id: target.referredByAdminId }, select: { id: true, name: true, email: true } })
      : null;
    return ok({
      user: {
        id: target.id, name: target.name, email: target.email, phone: target.phone, role: target.role,
        cash: dec(target.cashBalance), coins: target.coins, joinedAt: target.createdAt.toISOString(),
        referralCodeUsed: target.referralCodeUsed,
        referringAdmin,
      },
      deposits: deposits.map((d) => ({
        id: d.id, amount: dec(d.amount), method: d.method, pctInForce: dec(d.pctInForce),
        commission: dec(d.commission), createdAt: d.createdAt.toISOString(),
      })),
      totals: {
        deposits: deposits.length,
        totalDeposited: round2(deposits.reduce((s, d) => s + dec(d.amount), 0)),
        totalCommission: round2(deposits.reduce((s, d) => s + dec(d.commission), 0)),
        coinsGiven: redemptions * 5,
      },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
