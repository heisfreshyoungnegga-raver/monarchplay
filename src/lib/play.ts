import { randomInt } from "node:crypto";

/**
 * Server-decided game draws. Only games listed in PLAY_GATED_GAMES may
 * settle through POST /api/games/play — the server draws the random
 * outcome, settles the round atomically, and the client animates to the
 * returned outcome. Settling one via /api/games/settle is rejected, so a
 * client cannot bypass the draw (no fishing: every /play call settles,
 * the stake is debited whether the round wins or not).
 * Crash games are NOT here — their HMAC crash point is provably fair and
 * is never adjusted per user.
 */
export const PLAY_GATED_GAMES = new Set(["royale-roulette"]);

export type RouletteBetKind = "straight" | "red" | "black" | "even" | "odd";

export const RED_NUMS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

export function rouletteNaturalProb(betKind: RouletteBetKind): number {
  return betKind === "straight" ? 1 / 37 : 18 / 37;
}

/** Draw a European roulette spin (0–36) and pay a bet at natural odds. */
export function drawRoulette(betKind: RouletteBetKind, betNumber?: number): { number: number; won: boolean; multiplier: number } {
  const number = randomInt(0, 37);
  let won = false;
  let multiplier = 0;
  if (betKind === "straight") {
    won = betNumber !== undefined && number === betNumber;
    multiplier = won ? 36 : 0;
  } else if (betKind === "red") {
    won = RED_NUMS.has(number);
    multiplier = won ? 2 : 0;
  } else if (betKind === "black") {
    won = number !== 0 && !RED_NUMS.has(number);
    multiplier = won ? 2 : 0;
  } else if (betKind === "even") {
    won = number !== 0 && number % 2 === 0;
    multiplier = won ? 2 : 0;
  } else {
    won = number % 2 === 1;
    multiplier = won ? 2 : 0;
  }
  return { number, won, multiplier };
}
