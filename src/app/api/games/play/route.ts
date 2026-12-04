import { requireAuth } from "@/lib/auth";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { AuthError } from "@/lib/errors";
import { settleGame } from "@/lib/settle";
import { drawRoulette, PLAY_GATED_GAMES, type RouletteBetKind } from "@/lib/play";

/** Server-drawn play — only for PLAY_GATED_GAMES (Royale Roulette).
 * The server draws, settles atomically, and returns the outcome for the
 * client to animate to. Every call settles; the stake is debited win or lose. */
export async function POST(req: Request) {
  try {
    const user = await requireAuth();
    const body = await readJson<{ game?: string; stake?: number; betKind?: RouletteBetKind; betNumber?: number }>(req);
    if (!body) return fail("Invalid JSON body");
    if (!body.game || !PLAY_GATED_GAMES.has(body.game)) return fail("This game does not use server-drawn play", 400);
    const stake = Number(body.stake);
    if (!Number.isFinite(stake) || stake <= 0) return fail("Stake must be > 0");
    const betKind = body.betKind ?? "red";
    const drawn = drawRoulette(betKind, body.betNumber);
    const payout = stake * drawn.multiplier;
    const settled = await settleGame(user.id, body.game, "cash", stake, payout, { number: drawn.number, betKind, won: drawn.won }, { viaPlay: true });
    return ok({ game: body.game, number: drawn.number, won: drawn.won, multiplier: drawn.multiplier, payout: settled.payout, cash: settled.cash, coins: settled.coins });
  } catch (err) {
    if (err instanceof AuthError) return toErrorResponse(err);
    if (err instanceof Error) return fail(err.message, 400);
    return toErrorResponse(err);
  }
}
