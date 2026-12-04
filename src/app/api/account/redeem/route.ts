import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { normalizeCode } from "@/lib/serialize";

/** POST /api/account/redeem — redeem a referral code for exactly 5
 * coins. 409 if this user already redeemed any code, ever. */
export async function POST(req: Request) {
  try {
    const user = await requireAuth();
    const body = await readJson<{ code?: string }>(req);
    if (!body?.code) return fail("Code is required", 400);
    const code = normalizeCode(body.code);
    const row = await prisma.referralCode.findUnique({ where: { code }, select: { id: true, active: true } });
    if (!row || !row.active) return fail("Invalid referral code", 400);
    const existing = await prisma.redemption.findUnique({ where: { userId: user.id } });
    if (existing) return fail("You have already redeemed a referral code", 409);
    const updated = await prisma.$transaction(async (tx) => {
      await tx.redemption.create({ data: { userId: user.id, codeId: row.id, coins: 5 } });
      return tx.user.update({ where: { id: user.id }, data: { coins: { increment: 5 } }, select: { coins: true } });
    });
    return ok({ coins: updated.coins, redeemedCode: code, bonusCoins: 5 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
