import { dec, round2 } from "./money";

/**
 * Commission — legacy flat-% model (the pre-rules-engine behaviour
 * documented in Royale Gold's commission.ts): when a player was referred
 * by an admin, the admin's commissionPct in force at deposit time is
 * FROZEN on the DepositEvent (pctInForce + commission = amount x pct).
 * Changing the admin's % later never rewrites the event.
 *
 * NOT ported in the scaffold phase: the revshare/turnover rules engine
 * (CommissionRule rows, earnings on activity rather than on the deposit).
 * The deposit route stamps the legacy model until the engine lands.
 */
export function frozenCommission(adminCommissionPct: number | null | undefined, amount: number): { pctInForce: number; commission: number } {
  const pct = adminCommissionPct != null ? dec(adminCommissionPct) : 0;
  return { pctInForce: round2(pct), commission: round2((amount * pct) / 100) };
}
