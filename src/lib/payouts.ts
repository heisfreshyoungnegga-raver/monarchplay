import { prisma } from "./prisma";
import { dec, round2 } from "./money";

/**
 * Admin commission payout balances — one basis everywhere (admin portal
 * + owner oversight), so the two sides can never disagree:
 *
 *   earned     = legacy frozen DepositEvent commission for this admin
 *                (pctInForce frozen at deposit time), in the admin's
 *                currency. DepositEvent aggregates MUST filter by
 *                fiatCurrency — never sum across fiats (schema comment).
 *   paid       = sum of CommissionPayout rows (owner-recorded payments).
 *   requested  = sum of AdminPayoutRequest rows in pending + approved —
 *                reserved against the balance, so the same cedi can
 *                never be requested twice.
 *   available  = earned − paid − requested.
 *
 * NOTE: this is the LEGACY basis — the same one /api/owner/payouts
 * uses for settlement. The rules engine (CommissionRule revshare /
 * turnover, src/lib/commission.ts) computes a different per-day
 * number when a rule is in force; no rule rows exist yet (0 in the
 * live DB, 2026-12-05), so legacy is the live basis. If rules are
 * ever turned on, the payout basis needs an explicit decision from
 * the owner before it changes.
 */

export interface PayoutSummary {
  earned: number;
  paid: number;
  requested: number;
  available: number;
  fiatCurrency: string;
}

/** Legacy frozen commission earned by an admin, in one currency. */
export async function earnedCommission(adminId: string, fiatCurrency: string): Promise<number> {
  const agg = await prisma.depositEvent.aggregate({
    where: { adminId, fiatCurrency },
    _sum: { commission: true },
  });
  return round2(dec(agg._sum.commission));
}

/** Commission already paid to an admin (owner-recorded rows). */
export async function paidCommission(adminId: string, fiatCurrency: string): Promise<number> {
  const agg = await prisma.commissionPayout.aggregate({
    where: { adminId, fiatCurrency },
    _sum: { amount: true },
  });
  return round2(dec(agg._sum.amount));
}

/** Commission reserved by open payout requests (pending + approved). */
export async function requestedCommission(adminId: string, fiatCurrency: string): Promise<number> {
  const agg = await prisma.adminPayoutRequest.aggregate({
    where: { adminId, fiatCurrency, status: { in: ["pending", "approved"] } },
    _sum: { amount: true },
  });
  return round2(dec(agg._sum.amount));
}

/** The full balance picture for one admin in one currency. */
export async function payoutSummary(adminId: string, fiatCurrency: string): Promise<PayoutSummary> {
  const [earned, paid, requested] = await Promise.all([
    earnedCommission(adminId, fiatCurrency),
    paidCommission(adminId, fiatCurrency),
    requestedCommission(adminId, fiatCurrency),
  ]);
  return { earned, paid, requested, available: round2(earned - paid - requested), fiatCurrency };
}

export const PAYOUT_METHODS = ["MTN", "Telecel", "AirtelTigo", "bank", "cash"] as const;
export type PayoutMethod = (typeof PAYOUT_METHODS)[number];

export function isPayoutMethod(value: unknown): value is PayoutMethod {
  return typeof value === "string" && (PAYOUT_METHODS as readonly string[]).includes(value);
}

export function isMomoMethod(method: string): boolean {
  return method === "MTN" || method === "Telecel" || method === "AirtelTigo";
}
