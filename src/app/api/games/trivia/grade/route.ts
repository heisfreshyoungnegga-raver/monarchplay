import { Prisma } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { AuthError } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { prisma } from "@/lib/prisma";
import { consumeTriviaRound } from "../questions/route";

/**
 * POST /api/games/trivia/grade — grade a dealt round.
 * Request: { roundToken, answers[10] } (answers in question order).
 * Payout: 7→10, 8→12, 9→15, 10→25 coins; anything else → 0.
 * Entry 5 coins debited + payout credited in ONE transaction, and the
 * round is recorded as a GameResult (so /api/games/stats sees it).
 */

export const TRIVIA_ENTRY_COINS = 5;

function triviaPayout(correct: number): number {
  if (correct === 10) return 25;
  if (correct === 9) return 15;
  if (correct === 8) return 12;
  if (correct === 7) return 10;
  return 0;
}

export async function POST(req: Request) {
  try {
    const user = await requireAuth();
    if (!rateLimit(`trivia-grade:${user.id}`, 10, 60_000)) {
      return fail("Too many attempts — try again in a minute", 429);
    }
    const body = await readJson<{ roundToken?: string; answers?: unknown }>(req);
    if (!body) return fail("Invalid JSON body");
    if (!body.roundToken || typeof body.roundToken !== "string") {
      return fail("roundToken is required");
    }
    if (!Array.isArray(body.answers) || body.answers.length !== 10) {
      return fail("answers must be an array of 10 answer indices");
    }
    const answers = body.answers as unknown[];
    if (answers.some((a) => typeof a !== "number" || !Number.isInteger(a) || a < 0 || a > 3)) {
      return fail("each answer must be an option index 0–3");
    }

    const round = consumeTriviaRound(body.roundToken, user.id);
    if (!round) return fail("Invalid or expired round token", 400);

    const breakdown = round.answerIndices.map((correctIndex, i) => ({
      question: i + 1,
      correct: answers[i] === correctIndex,
    }));
    const correct = breakdown.filter((b) => b.correct).length;
    const payoutCoins = triviaPayout(correct);

    const settled = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const dbUser = await tx.user.findUnique({ where: { id: user.id } });
      if (!dbUser || !dbUser.active) throw new AuthError(401, "Account not found or inactive");
      if (dbUser.blockedAt) throw new AuthError(403, "This account is blocked");
      if (dbUser.coins < TRIVIA_ENTRY_COINS) {
        throw new Error("Insufficient coins — trivia entry is 5 coins");
      }
      const xp = dbUser.xp + 1;
      const level = Math.floor(xp / 100) + 1;
      const updated = await tx.user.update({
        where: { id: user.id },
        data: { coins: dbUser.coins - TRIVIA_ENTRY_COINS + payoutCoins, xp, level },
      });
      await tx.gameResult.create({
        data: {
          userId: user.id,
          game: "trivia",
          currency: "coins",
          fiatCurrency: dbUser.currency ?? "GHS",
          stake: TRIVIA_ENTRY_COINS,
          payout: payoutCoins,
          result: { correct, total: 10 },
        },
      });
      return updated;
    });

    return ok({
      correct,
      total: 10,
      payoutCoins,
      cash: Number(settled.cashBalance),
      coins: settled.coins,
      breakdown,
    });
  } catch (err) {
    if (err instanceof AuthError) return toErrorResponse(err);
    if (err instanceof Error) return fail(err.message, 400);
    return toErrorResponse(err);
  }
}
