import crypto from "node:crypto";
import { requireAuth } from "@/lib/auth";
import { fail, ok, toErrorResponse } from "@/lib/http";
import { AuthError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/games/trivia/questions — deal 10 random questions, answers
 * NEVER included. The roundToken is single-use, 30-min, and binds the
 * dealt question ids + answer indices to the user who drew them.
 * Rounds live in server memory (like crash rounds, v1).
 */

export interface TriviaRound {
  userId: string;
  questionIds: string[];
  answerIndices: number[];
  expiresAt: number;
}

const TRIVIA_ROUND_TTL_MS = 30 * 60 * 1000;

const rounds = new Map<string, TriviaRound>();

export function issueTriviaRound(userId: string, questionIds: string[], answerIndices: number[]): string {
  const roundToken = crypto.randomUUID();
  rounds.set(roundToken, { userId, questionIds, answerIndices, expiresAt: Date.now() + TRIVIA_ROUND_TTL_MS });
  for (const [token, r] of rounds) {
    if (Date.now() > r.expiresAt) rounds.delete(token);
  }
  return roundToken;
}

/** Consume a round token (single-use): returns the round or null when unknown, expired, or not this user's. */
export function consumeTriviaRound(roundToken: string, userId: string): TriviaRound | null {
  const round = rounds.get(roundToken);
  if (!round) return null;
  rounds.delete(roundToken);
  if (round.userId !== userId) return null;
  if (Date.now() > round.expiresAt) return null;
  return round;
}

export async function GET() {
  try {
    const user = await requireAuth();
    const ids = await prisma.triviaQuestion.findMany({ select: { id: true } });
    if (ids.length < 10) {
      return fail("Trivia is not available right now — fewer than 10 questions", 503);
    }
    // Fisher–Yates shuffle of ids, deal 10.
    const shuffled = [...ids];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = crypto.randomInt(0, i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const dealtIds = shuffled.slice(0, 10).map((r) => r.id);
    type TriviaRow = { id: string; question: string; options: unknown; answerIndex: number; category: string };
    const rows: TriviaRow[] = await prisma.triviaQuestion.findMany({
      where: { id: { in: dealtIds } },
      select: { id: true, question: true, options: true, answerIndex: true, category: true },
    });
    const byId = new Map(rows.map((r) => [r.id, r] as [string, TriviaRow]));
    const questions = dealtIds
      .map((id) => byId.get(id))
      .filter((r): r is TriviaRow => r !== undefined)
      .map((r) => ({
        id: r.id,
        question: r.question,
        options: Array.isArray(r.options) ? (r.options as unknown[]) : [],
        category: r.category,
      }));
    if (questions.length < 10) {
      return fail("Trivia is not available right now — fewer than 10 questions", 503);
    }
    const answerIndices = dealtIds.map((id) => byId.get(id)?.answerIndex ?? 0);
    const roundToken = issueTriviaRound(user.id, dealtIds, answerIndices);
    return ok({ roundToken, questions });
  } catch (err) {
    if (err instanceof AuthError) return toErrorResponse(err);
    if (err instanceof Error) return fail(err.message, 400);
    return toErrorResponse(err);
  }
}
