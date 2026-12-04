import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ok, toErrorResponse } from "@/lib/http";
import { dec } from "@/lib/money";

/**
 * GET /api/wallet — the signed-in user's balances with the Stake /
 * Winnings split (stake + winnings = cash). WinWallet may not exist on
 * a fresh DB — reads degrade to winnings 0 instead of 500ing.
 */
export async function GET() {
  try {
    const user = await requireAuth();
    let winnings = 0;
    try {
      const ww = await prisma.winWallet.findUnique({ where: { userId: user.id } });
      if (ww) winnings = dec(ww.winnings);
    } catch { winnings = 0; }
    const cash = dec(user.cashBalance);
    const stake = Math.max(0, Math.round((cash - winnings) * 100) / 100);
    return ok({
      cash,
      coins: user.coins,
      sim: dec(user.simBalance),
      stake,
      winnings: Math.min(winnings, cash),
      currency: user.currency ?? "GHS",
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
