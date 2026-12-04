import { requireAuth } from "@/lib/auth";
import { fail, ok, toErrorResponse } from "@/lib/http";
import { AuthError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { cashOutSportBet } from "@/lib/sports-settle";
import { toUiBet } from "@/lib/sports";

/**
 * POST /api/sports/bets/:id/cashout — cash out an open bet early.
 * Value: stake x the product of the odds of the legs already won
 * (undecided legs forfeited; a multiple with a lost leg has no value;
 * a system needs k legs won first). The credited value lands in cash
 * in the same transaction that marks the bet "cashed-out".
 * Response: { bet: SportsBet }.
 */
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth();
    const { id } = await ctx.params;
    await cashOutSportBet(user.id, id);
    const full = await prisma.sportBet.findUnique({
      where: { id },
      include: { legs: { include: { match: true } } },
    });
    if (!full) return fail("Bet not found", 404);
    return ok({ bet: toUiBet(full) });
  } catch (err) {
    if (err instanceof AuthError) return toErrorResponse(err);
    if (err instanceof Error) return fail(err.message, 400);
    return toErrorResponse(err);
  }
}
