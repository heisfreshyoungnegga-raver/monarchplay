import { Prisma } from "@prisma/client";
import { dec, round2 } from "./money";

/**
 * Per-player limits (P1 Batch 1 A20), enforced server-side in
 * settleGame (max stake, daily loss, cool-off, self-exclusion), the
 * play route (same, before the draw — via settleGame) and the deposit
 * route (daily deposit max). Null = no limit on that field.
 */
export interface LimitsCheck { ok: boolean; reason?: string }

export async function checkPlayLimits(
  tx: Prisma.TransactionClient,
  userId: string,
  currency: "cash" | "coins",
  stake: number,
): Promise<LimitsCheck> {
  const limits = await tx.playerLimit.findUnique({ where: { userId } });
  if (!limits) return { ok: true };
  const now = new Date();
  if (limits.selfExcludedUntil && limits.selfExcludedUntil > now) {
    return { ok: false, reason: `You are self-excluded until ${limits.selfExcludedUntil.toISOString().slice(0, 10)}` };
  }
  if (limits.coolOffUntil && limits.coolOffUntil > now) {
    return { ok: false, reason: `Cool-off active until ${limits.coolOffUntil.toISOString().slice(0, 10)}` };
  }
  if (limits.maxStake != null && currency === "cash" && stake > dec(limits.maxStake)) {
    return { ok: false, reason: `Your max stake is GH₵ ${dec(limits.maxStake).toFixed(2)}` };
  }
  if (limits.maxLossPerDay != null && currency === "cash") {
    const start = new Date(`${now.toISOString().slice(0, 10)}T00:00:00.000Z`);
    const results = await tx.gameResult.findMany({ where: { userId, currency: "cash", createdAt: { gte: start } }, select: { stake: true, payout: true } });
    const loss = round2(results.reduce((s, r) => s + dec(r.stake) - dec(r.payout), 0));
    if (loss + stake > dec(limits.maxLossPerDay)) {
      return { ok: false, reason: `Your daily loss limit is GH₵ ${dec(limits.maxLossPerDay).toFixed(2)}` };
    }
  }
  return { ok: true };
}

export async function checkDepositLimits(tx: Prisma.TransactionClient, userId: string, amount: number): Promise<LimitsCheck> {
  const limits = await tx.playerLimit.findUnique({ where: { userId } });
  if (!limits) return { ok: true };
  const now = new Date();
  if (limits.selfExcludedUntil && limits.selfExcludedUntil > now) {
    return { ok: false, reason: `You are self-excluded until ${limits.selfExcludedUntil.toISOString().slice(0, 10)}` };
  }
  if (limits.maxDepositPerDay != null) {
    const start = new Date(`${now.toISOString().slice(0, 10)}T00:00:00.000Z`);
    const agg = await tx.depositEvent.aggregate({ where: { userId, createdAt: { gte: start } }, _sum: { amount: true } });
    const today = dec(agg._sum.amount);
    if (today + amount > dec(limits.maxDepositPerDay)) {
      return { ok: false, reason: `Your daily deposit limit is GH₵ ${dec(limits.maxDepositPerDay).toFixed(2)}` };
    }
  }
  return { ok: true };
}
