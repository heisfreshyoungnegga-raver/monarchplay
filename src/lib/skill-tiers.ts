import { getGame } from "./games";
import { round2 } from "./money";

/**
 * Skill-game payouts — pure score -> payout, tiers EXACTLY from
 * src/lib/games.ts notes. The client reports the achieved score; the
 * server (settle path) converts it with this function, so a client can
 * never invent a payout tier.
 *
 * - `stake` is the entry in game currency (cash 2dp, coins integer).
 * - `score` is game-specific (see each case): points, moves, lines,
 *   percent cleared, blocks, popped count, darts points, win/draw/loss,
 *   goals.
 * - Returns the payout in game currency (integer for coins, 2dp cash),
 *   0 when no tier is reached. Unknown slug throws.
 */

function multPayout(slug: string, stake: number, mult: number): number {
  const game = getGame(slug);
  if (game?.currency === "cash") return round2(stake * mult);
  return Math.floor(stake * mult);
}

export function skillPayout(slug: string, stake: number, score: number): number {
  if (!Number.isFinite(stake) || stake <= 0) throw new Error("Stake must be > 0");
  if (!Number.isFinite(score)) throw new Error("Score must be a number");
  const s = score;

  switch (slug) {
    // Coins, multiplier of stake.
    case "candy-crush": // >=500 x1, >=1000 x2, >=1500 x3
      return multPayout(slug, stake, s >= 1500 ? 3 : s >= 1000 ? 2 : s >= 500 ? 1 : 0);
    case "tetris": // >=800 x1, >=1500 x2, >=2500 x3
      return multPayout(slug, stake, s >= 2500 ? 3 : s >= 1500 ? 2 : s >= 800 ? 1 : 0);
    case "whack-a-mole": // multiplier = points / 110, capped x2
      return multPayout(slug, stake, Math.min(s / 110, 2));
    case "memory-match": // clear in <=5 moves -> x2 (score param = moves)
      return multPayout(slug, stake, s <= 5 && s > 0 ? 2 : 0);
    case "bingo-blitz": // lines: 1 -> x2, 2 -> x3, 3 (full house) -> x5
      return multPayout(slug, stake, s >= 3 ? 5 : s === 2 ? 3 : s === 1 ? 2 : 0);
    case "brick-breaker": // cleared %: 100 -> x5, >=80 -> x3, >=50 -> x2
      return multPayout(slug, stake, s >= 100 ? 5 : s >= 80 ? 3 : s >= 50 ? 2 : 0);
    case "stack-tower": // x0.5 per block, 10 blocks x5
      return multPayout(slug, stake, Math.min(Math.max(0, s) * 0.5, 5));
    case "bubble-shooter": // popped: >=30 -> x3, 999 = board cleared -> x5
      return multPayout(slug, stake, s === 999 ? 5 : s >= 30 ? 3 : 0);
    case "bullseye-darts": // points: >=100 -> x5, >=70 -> x3, >=40 -> x2
      return multPayout(slug, stake, s >= 100 ? 5 : s >= 70 ? 3 : s >= 40 ? 2 : 0);
    case "connect-four": // 1 = win -> x2, 0 = draw -> x1, -1 = loss -> 0
      return multPayout(slug, stake, s === 1 ? 2 : s === 0 ? 1 : 0);
    case "fruit-ninja": // >=400 -> x4, >=800 -> x8, >=1200 -> x10 (v1 tiers, ceiling x10)
      return multPayout(slug, stake, s >= 1200 ? 10 : s >= 800 ? 8 : s >= 400 ? 4 : 0);

    // Cash skill game.
    case "rocket-shooter": // goals: 1 -> x2, 2 -> x3, 3+ -> x4
      return multPayout(slug, stake, s >= 3 ? 4 : s === 2 ? 3 : s === 1 ? 2 : 0);

    // Flat coin payouts (stake ignored, entry 5).
    case "snake": // >=100 -> 10, >=200 -> 20, >=300 -> 40 coins
      return s >= 300 ? 40 : s >= 200 ? 20 : s >= 100 ? 10 : 0;
    case "2048": // >=256 -> 10, >=512 -> 20, >=1024 -> 50 coins
      return s >= 1024 ? 50 : s >= 512 ? 20 : s >= 256 ? 10 : 0;

    default:
      throw new Error(`Unknown skill game: ${slug}`);
  }
}
