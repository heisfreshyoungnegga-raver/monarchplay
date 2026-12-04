import { prisma } from "./prisma";
import { dec, round2 } from "./money";
import { dayRange } from "./downline";

/**
 * Commission — two layers, both live:
 * 1. Legacy flat-% model: when a player was referred by an admin, the
 *    admin's commissionPct in force at deposit time is FROZEN on the
 *    DepositEvent (pctInForce + commission = amount x pct). Changing
 *    the admin's % later never rewrites the event. The deposit route
 *    stamps this model.
 * 2. Rules engine (CommissionRule rows): one rule per admin per model,
 *    versioned by effectiveFrom — the rule in force on a day (latest
 *    effectiveFrom <= that day) is what that day pays. model "revshare"
 *    = % of the downline's net loss (stakes − payouts); "turnover" =
 *    % of total stakes. A rule with adminId null is the GLOBAL default.
 *    Rules are never deleted — a new rule supersedes the old one, so
 *    past days stay frozen. When no rule is in force for a day, the
 *    legacy frozen DepositEvent commission is what the day pays.
 */

export function frozenCommission(adminCommissionPct: number | null | undefined, amount: number): { pctInForce: number; commission: number } {
  const pct = adminCommissionPct != null ? dec(adminCommissionPct) : 0;
  return { pctInForce: round2(pct), commission: round2((amount * pct) / 100) };
}

export interface DayCommission {
  model: "legacy" | "revshare" | "turnover";
  rate: number;
  base: number;
  commission: number;
  deposits: number;
  totalAmount: number;
}

/** The rule in force for an admin on a day (own rule, else global). */
export async function ruleInForce(adminId: string, dateStr: string) {
  const day = new Date(`${dateStr}T23:59:59.999Z`);
  const own = await prisma.commissionRule.findFirst({
    where: { adminId, effectiveFrom: { lte: day } },
    orderBy: { effectiveFrom: "desc" },
  });
  if (own) return own;
  return prisma.commissionRule.findFirst({
    where: { adminId: null, effectiveFrom: { lte: day } },
    orderBy: { effectiveFrom: "desc" },
  });
}

/**
 * What one admin earned on one UTC day. Rule-based when a rule is in
 * force (revshare/turnover over the downline's GameResults that day),
 * otherwise the legacy frozen DepositEvent commission.
 */
export async function commissionForAdminDay(adminId: string, dateStr: string): Promise<DayCommission> {
  const { start, end } = dayRange(dateStr);
  const deposits = await prisma.depositEvent.findMany({
    where: { adminId, createdAt: { gte: start, lte: end } },
    select: { amount: true, commission: true },
  });
  const totalAmount = round2(deposits.reduce((s, d) => s + dec(d.amount), 0));
  const legacy = round2(deposits.reduce((s, d) => s + dec(d.commission), 0));

  const rule = await ruleInForce(adminId, dateStr);
  if (!rule) return { model: "legacy", rate: 0, base: totalAmount, commission: legacy, deposits: deposits.length, totalAmount };

  const rate = dec(rule.rate);
  const downline = await prisma.user.findMany({ where: { referredByAdminId: adminId }, select: { id: true } });
  const ids = downline.map((u) => u.id);
  const results = ids.length > 0
    ? await prisma.gameResult.findMany({ where: { userId: { in: ids }, currency: "cash", createdAt: { gte: start, lte: end } }, select: { stake: true, payout: true } })
    : [];
  const stakes = round2(results.reduce((s, r) => s + dec(r.stake), 0));
  const payouts = round2(results.reduce((s, r) => s + dec(r.payout), 0));
  if (rule.model === "turnover") {
    return { model: "turnover", rate, base: stakes, commission: round2((stakes * rate) / 100), deposits: deposits.length, totalAmount };
  }
  const netLoss = Math.max(0, round2(stakes - payouts));
  return { model: "revshare", rate, base: netLoss, commission: round2((netLoss * rate) / 100), deposits: deposits.length, totalAmount };
}

/** Sum of DepositEvent commission owed to an admin across all time (legacy view). */
export async function legacyCommissionAllTime(adminId: string): Promise<number> {
  const agg = await prisma.depositEvent.aggregate({ where: { adminId }, _sum: { commission: true } });
  return round2(dec(agg._sum.commission));
}
