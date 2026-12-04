import { Prisma } from "@prisma/client";
import { AuthError } from "./errors";
import { prisma } from "./prisma";
import { getGame } from "./games";
import { dec, round2 } from "./money";
import { getCrashRound } from "./crash";
import { PLAY_GATED_GAMES } from "./play";
import { skillPayout } from "./skill-tiers";
import { creditWinProfit, clampWinnings } from "./win-logic";
import { checkPlayLimits } from "./limits";

/**
 * Skill games settle through /api/games/settle with a client-reported
 * score — the server re-validates the payout against the tier table
 * (skillPayout), so a client can never mint money by inventing a
 * score. Trivia is NOT here — it grades through its own route.
 */
export const SKILL_GAME_SLUGS = new Set([
  "fruit-ninja", "candy-crush", "tetris", "whack-a-mole", "memory-match",
  "snake", "2048", "bingo-blitz", "brick-breaker", "stack-tower",
  "bubble-shooter", "bullseye-darts", "connect-four", "rocket-shooter",
]);

/**
 * The single server-side settlement path (MonarchPlay clean implementation
 * of the Royale Gold contract, same rules):
 * - game must exist; currency must match the game's currency (cash/coins never mix)
 * - stake > 0; payout >= 0; payout <= stake x maxMultiplier (game catalogue,
 *   or a GameConfig maxMultiplier override when the owner set one)
 * - crash games: when a roundId is supplied, the cash-out multiplier must
 *   never exceed the server's stored crash point for that round
 * - play-gated games settle ONLY through /api/games/play (server draw)
 * - everything moves inside ONE Prisma transaction; the client NEVER sends
 *   balances — only game, currency, stake and payout, all re-validated here
 * - coins are integers and are never converted to cash
 *
 * NOT ported in the scaffold phase (listed honestly in README):
 * Royale Gold's live win-chance economy factor, per-deposit win allowance
 * cap, jackpot contributions and per-player limits. Those change the
 * credited payout; until they are ported, the payout requested (within
 * the caps above) is the payout credited.
 */
export const CRASH_GAME_SLUGS = new Set(["aviator-gold", "jet-fly", "car-crash", "balloon-burst"]);

export async function settleGame(
  userId: string,
  gameSlug: string,
  currency: "cash" | "coins",
  stake: number,
  payout: number,
  result?: Record<string, unknown> | null,
  opts?: { roundId?: string; viaPlay?: boolean },
) {
  const game = getGame(gameSlug);
  if (!game) throw new Error(`Unknown game: ${gameSlug}`);
  if (PLAY_GATED_GAMES.has(gameSlug) && !opts?.viaPlay) {
    throw new Error(`${game.name} settles through /api/games/play only`);
  }
  if (game.currency !== currency) {
    throw new Error(`${game.name} is a ${game.currency} game — settle in ${game.currency} only`);
  }
  if (!Number.isFinite(stake) || stake <= 0) throw new Error("Stake must be > 0");
  if (!Number.isFinite(payout) || payout < 0) throw new Error("Payout must be >= 0");
  if (currency === "coins" && !Number.isInteger(payout)) throw new Error("Coin payouts are whole coins");

  let maxMultiplier = game.maxMultiplier;
  let minBet = currency === "coins" ? 1 : 1;
  try {
    const cfg = await prisma.gameConfig.findUnique({ where: { slug: gameSlug } });
    if (cfg) {
      if (cfg.maxMultiplier != null) maxMultiplier = dec(cfg.maxMultiplier);
      if (cfg.minBet != null) minBet = dec(cfg.minBet);
      if (cfg.killed || cfg.visible === false) throw new Error(`${game.name} is not available right now`);
    }
  } catch (e) {
    if (e instanceof Error && e.message.includes("not available")) throw e;
    // GameConfig table missing (fresh DB before migrations) — fall back to catalogue rules.
  }
  if (stake < minBet) throw new Error(`Minimum stake for ${game.name} is ${currency === "coins" ? `${minBet} coins` : `GH₵ ${minBet.toFixed(2)}`}`);
  if (payout > round2(stake * maxMultiplier) + 1e-9) {
    throw new Error(`Payout exceeds ${game.name} max multiplier ×${maxMultiplier}`);
  }

  if (opts?.roundId) {
    if (!CRASH_GAME_SLUGS.has(gameSlug)) throw new Error("roundId is only valid for crash games");
    const round = getCrashRound(opts.roundId);
    if (!round) throw new Error("Unknown crash round");
    const mult = payout / stake;
    if (mult > round.crashPoint + 1e-9) throw new Error("Cash-out exceeds the crash point");
  }

  // Skill games: the payout must match the tier the reported score earns.
  if (SKILL_GAME_SLUGS.has(gameSlug) && !opts?.viaPlay) {
    const score = result && typeof result.score === "number" ? result.score : null;
    if (score === null) throw new Error("A score is required to settle this game");
    const allowed = skillPayout(gameSlug, stake, score);
    if (payout > allowed + 1e-9) throw new Error(`Payout exceeds the tier for that score (max ${allowed})`);
  }

  const settled = await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (!user || !user.active) throw new AuthError(401, "Account not found or inactive");
    if (user.blockedAt) throw new AuthError(403, "This account is blocked");
    // Per-player limits (max stake, daily loss, cool-off, self-exclusion).
    const limits = await checkPlayLimits(tx, userId, currency, stake);
    if (!limits.ok) throw new Error(limits.reason ?? "Play limit reached");
    const cash = dec(user.cashBalance);
    const coins = user.coins;
    if (currency === "cash" && cash < stake) throw new Error("Insufficient cash balance");
    if (currency === "coins" && coins < stake) throw new Error("Insufficient coins");

    // Win-allowance cap (owner dial, silent): only the PROFIT is capped,
    // the stake always returns in full. The credited payout may be less
    // than the requested one — that is the credited amount, returned as-is.
    let effectivePayout = payout;
    let winningsBalance = 0;
    if (currency === "cash" && payout > stake) {
      const fiat = user.currency ?? "GHS";
      const { credited } = await creditWinProfit(tx, userId, fiat, round2(payout - stake));
      effectivePayout = round2(stake + credited);
    }
    const newCash = currency === "cash" ? round2(cash - stake + effectivePayout) : cash;
    const newCoins = currency === "coins" ? coins - Math.floor(stake) + Math.floor(payout) : coins;
    const xp = user.xp + 1;
    const level = Math.floor(xp / 100) + 1;
    const updated = await tx.user.update({
      where: { id: userId },
      data: {
        cashBalance: new Prisma.Decimal(newCash.toFixed(2)),
        coins: newCoins,
        xp,
        level,
      },
    });
    if (currency === "cash") {
      await clampWinnings(tx, userId, newCash);
      try {
        const ww = await tx.winWallet.findUnique({ where: { userId } });
        winningsBalance = ww ? dec(ww.winnings) : 0;
      } catch { winningsBalance = 0; }
    }
    const gameResult = await tx.gameResult.create({
      data: {
        userId,
        game: gameSlug,
        currency,
        fiatCurrency: user.currency ?? "GHS",
        stake: new Prisma.Decimal(round2(stake).toFixed(2)),
        payout: new Prisma.Decimal(round2(effectivePayout).toFixed(2)),
        result: result ? (result as Prisma.InputJsonValue) : Prisma.JsonNull,
      },
    });
    return { updated, gameResult, effectivePayout, winningsBalance };
  });

  // Jackpot contributions (best-effort, outside the settle transaction
  // so a missing jackpot table can never break a settle): a % of every
  // cash stake feeds the active jackpots for this game (or "all").
  if (currency === "cash") {
    void contributeJackpot(gameSlug, stake).catch(() => {});
  }

  return {
    payout: currency === "coins" ? Math.floor(settled.effectivePayout) : round2(settled.effectivePayout),
    cash: dec(settled.updated.cashBalance),
    coins: settled.updated.coins,
    sim: dec(settled.updated.simBalance),
    xp: settled.updated.xp,
    level: settled.updated.level,
    stakeBalance: round2(dec(settled.updated.cashBalance) - settled.winningsBalance),
    winningsBalance: round2(settled.winningsBalance),
    gameResult: settled.gameResult,
  };
}

/** Feed active jackpots from a cash stake. Best-effort: any failure
 * (e.g. tables not migrated yet) is swallowed — the settle already landed. */
async function contributeJackpot(gameSlug: string, stake: number): Promise<void> {
  const jackpots = await prisma.jackpot.findMany({ where: { active: true, OR: [{ gameSlug }, { gameSlug: "all" }] }, select: { id: true, contributionPct: true } });
  for (const j of jackpots) {
    const amount = round2((stake * dec(j.contributionPct)) / 100);
    if (amount <= 0) continue;
    await prisma.jackpotPot.upsert({
      where: { jackpotId: j.id },
      create: { jackpotId: j.id, pot: amount },
      update: { pot: { increment: amount } },
    });
  }
}
