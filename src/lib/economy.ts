import { prisma } from "./prisma";

/**
 * SIM-vs-LIVE win-chance economy (adapted from Royale Gold's economy.ts).
 *
 * - LIVE: win chance FALLS as the user's lifetime deposited amount rises:
 *   liveFactor = max(0.5, 1 - 0.05 * floor(lifetimeDeposited / decayStep)).
 *   Lifetime deposits are summed per FIAT (DepositEvent.fiatCurrency);
 *   the decay step comes from CurrencyConfig for that fiat (GHS 100,
 *   NGN 10,000). A table miss degrades to the defaults, never a 500.
 * - SIM: win probability x 2, capped at 0.9.
 * - Coin games are unaffected (factor 1): coins are play-only.
 * - Crash games are EXCLUDED — their HMAC crash point is never adjusted.
 *
 * The factor is applied at the DRAW inside POST /api/games/play, never
 * to a drawn result.
 */

export const SIM_WIN_BOOST = 2.0;
export const SIM_WIN_PROB_CAP = 0.9;
export const LIVE_DECAY_PER_STEP = 0.05;
export const LIVE_FACTOR_FLOOR = 0.5;
export const LIVE_DECAY_STEP_GHS = 100;
export const LIVE_DECAY_STEP_NGN = 10_000;

export function defaultDecayStep(fiatCurrency: string): number {
  return fiatCurrency === "NGN" ? LIVE_DECAY_STEP_NGN : LIVE_DECAY_STEP_GHS;
}

/** Decay step for a fiat from CurrencyConfig, defaulting when the table/row is missing. */
export async function getDecayStep(fiatCurrency: string): Promise<number> {
  try {
    const cfg = await prisma.currencyConfig.findUnique({
      where: { currency: fiatCurrency },
      select: { decayStep: true },
    });
    const step = cfg ? Number(cfg.decayStep) : NaN;
    return Number.isFinite(step) && step > 0 ? step : defaultDecayStep(fiatCurrency);
  } catch {
    return defaultDecayStep(fiatCurrency);
  }
}

/** Total the user has ever deposited IN ONE FIAT. Never sum across fiats. */
export async function getLifetimeDeposited(userId: string, fiatCurrency: string): Promise<number> {
  const agg = await prisma.depositEvent.aggregate({
    where: { userId, fiatCurrency },
    _sum: { amount: true },
  });
  return Number(agg._sum.amount ?? 0);
}

/** Pure LIVE factor for a lifetime-deposited total. 1.0 -> floor 0.5. */
export function liveFactorFor(lifetimeDeposited: number, decayStep: number = LIVE_DECAY_STEP_GHS): number {
  const steps = Math.floor(Math.max(0, lifetimeDeposited) / Math.max(1, decayStep));
  return Math.max(LIVE_FACTOR_FLOOR, 1 - steps * LIVE_DECAY_PER_STEP);
}

/** LIVE win-chance factor for a user in one fiat. */
export async function liveFactor(userId: string, fiatCurrency: string): Promise<number> {
  const [lifetimeDeposited, decayStep] = await Promise.all([
    getLifetimeDeposited(userId, fiatCurrency),
    getDecayStep(fiatCurrency),
  ]);
  return liveFactorFor(lifetimeDeposited, decayStep);
}

/**
 * SIM win probability: natural probability x 2, capped at 0.9.
 * (For SIM draws — a SIM outcome can never settle for real cash.)
 */
export function simFactor(naturalProb: number): number {
  return Math.min(Math.max(0, naturalProb) * SIM_WIN_BOOST, SIM_WIN_PROB_CAP);
}

/** Adjusted win probability: natural x factor (REAL, uncapped above 0.9); SIM goes through simFactor. */
export function adjustedWinProb(naturalProb: number, factor: number, sim = false): number {
  if (sim) return simFactor(naturalProb);
  return Math.min(Math.max(0, naturalProb) * factor, 1);
}

/** Full economy snapshot for one user (drives GET /api/games/economy). */
export async function getEconomyForUser(userId: string, fiatCurrency: string) {
  const [lifetimeDeposited, decayStep] = await Promise.all([
    getLifetimeDeposited(userId, fiatCurrency),
    getDecayStep(fiatCurrency),
  ]);
  return {
    userId,
    currency: fiatCurrency,
    lifetimeDeposited,
    liveFactor: liveFactorFor(lifetimeDeposited, decayStep),
    liveFactorFloor: LIVE_FACTOR_FLOOR,
    simBoost: SIM_WIN_BOOST,
    simWinProbCap: SIM_WIN_PROB_CAP,
    decayPerStep: LIVE_DECAY_PER_STEP,
    decayStepGhs: LIVE_DECAY_STEP_GHS,
    decayStep,
  };
}
