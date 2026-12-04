import { requireAuth } from "@/lib/auth";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { AuthError } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { settleGame } from "@/lib/settle";
import { getGame } from "@/lib/games";
import { drawPlay, PLAY_GATED_GAMES } from "@/lib/play";
import { getLifetimeDeposited, liveFactor, SIM_WIN_BOOST } from "@/lib/economy";
import { round2 } from "@/lib/money";

/**
 * Server-drawn play — only for PLAY_GATED_GAMES. The server draws the
 * outcome with the economy factor applied and, in REAL mode, settles
 * atomically in the same request (every draw costs the stake — no
 * fishing for wins). The client animates to the returned outcome; it
 * never decides anything. SIM mode draws only (no money moves, no
 * balances in the response); a SIM outcome can never settle for real
 * cash. Crash games are never here (provably-fair HMAC point).
 *
 * Request: { game, currency, stake, mode?: "REAL" | "SIM", bet? }
 * (`choice` is accepted as an alias for `bet`.)
 */
export async function POST(req: Request) {
  try {
    const user = await requireAuth();
    if (!rateLimit(`play:${user.id}`, 30, 60_000)) {
      return fail("Too many attempts — try again in a minute", 429);
    }
    const body = await readJson<{
      game?: string;
      currency?: "cash" | "coins";
      stake?: number;
      mode?: "REAL" | "SIM";
      bet?: Record<string, unknown>;
      choice?: Record<string, unknown>;
    }>(req);
    if (!body) return fail("Invalid JSON body");
    if (!body.game) return fail("game is required");
    const game = getGame(body.game);
    if (!game) return fail(`Unknown game: ${body.game}`);
    if (!PLAY_GATED_GAMES.has(body.game)) {
      return fail(`${game.name} does not use server-drawn play`);
    }
    if (!body.currency) return fail("currency is required");
    if (body.currency !== game.currency) {
      return fail(`${game.name} is a ${game.currency} game — play in ${game.currency} only`);
    }
    const stake = Number(body.stake);
    if (!Number.isFinite(stake) || stake <= 0) return fail("Stake must be > 0");
    if (body.currency === "coins" && !Number.isInteger(stake)) {
      return fail("Coin stakes must be whole coins");
    }
    const mode = body.mode === "SIM" ? "SIM" : "REAL";
    const bet = body.bet ?? body.choice ?? {};

    const fiatCurrency = user.currency ?? "GHS";
    const lifetimeDeposited = await getLifetimeDeposited(user.id, fiatCurrency);
    // Coins are play money: factor 1. Cash REAL draws use the LIVE factor;
    // SIM draws use the x2 boost (capped at 0.9 inside the draw).
    const factor =
      body.currency === "coins" ? 1 : mode === "SIM" ? SIM_WIN_BOOST : await liveFactor(user.id, fiatCurrency);

    const drawn = drawPlay(body.game, bet, { factor, sim: mode === "SIM" });
    const payout =
      body.currency === "coins" ? Math.floor(stake * drawn.multiplier) : round2(stake * drawn.multiplier);

    // Jacks-or-better is a two-step game: the client deals with bet {}
    // and draws with bet {hold:[...]}. Only the DRAW stakes money — the
    // deal is a free preview draw (won/payout forced to 0 so no win
    // banner can render from it). Keyed on the PRESENCE of `hold`, not
    // its length: holding nothing and drawing still settles. A free deal
    // can never pay out (no settle, no balances, no gameResultId), so
    // fishing free deals gains nothing — the paid hand is always a
    // fresh draw.
    const isFreeDeal = body.game === "jacks-or-better" && bet.hold === undefined;
    if (mode === "SIM" || isFreeDeal) {
      return ok({
        game: body.game,
        currency: body.currency,
        stake,
        payout: isFreeDeal ? 0 : payout,
        won: isFreeDeal ? false : drawn.won,
        mult: isFreeDeal ? 0 : drawn.multiplier,
        factor,
        mode,
        lifetimeDeposited,
        result: drawn.result,
        ...(isFreeDeal ? { dealOnly: true } : {}),
      });
    }

    const settled = await settleGame(user.id, body.game, body.currency, stake, payout, drawn.result, { viaPlay: true });
    return ok({
      game: body.game,
      currency: body.currency,
      stake,
      payout: settled.payout,
      won: drawn.won,
      mult: drawn.multiplier,
      factor,
      mode,
      lifetimeDeposited,
      result: drawn.result,
      cash: settled.cash,
      coins: settled.coins,
      sim: settled.sim,
      xp: settled.xp,
      level: settled.level,
      stakeBalance: settled.stakeBalance,
      winningsBalance: settled.winningsBalance,
      gameResultId: settled.gameResult.id,
    });
  } catch (err) {
    if (err instanceof AuthError) return toErrorResponse(err);
    if (err instanceof Error) return fail(err.message, 400);
    return toErrorResponse(err);
  }
}
