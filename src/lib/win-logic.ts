import { randomInt } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { dec, round2 } from "./money";

/**
 * Win controls (Nov 2026, owner dials) — the per-fiat win rate and the
 * random win exception. All reads are P2021/P2022-safe: a DB without
 * these tables behaves as OFF and never 500s.
 *
 * - WinRate: a deposit of D creates a win allowance of D × rate%.
 *   Total game winnings from that deposit cannot exceed its allowance.
 *   The allowance is topped up at deposit time and drained as game
 *   winnings are credited. The stake itself always returns in full;
 *   only the PROFIT is capped. When the allowance is exhausted the
 *   credited payout is exactly the stake.
 * - WinException: that % of cash wins bypass the cap entirely (full
 *   natural profit, allowance NOT drained). The roll is server-side
 *   (Node crypto, inside the settle transaction) and the client can
 *   never influence it.
 * - WinWallet: the Winnings sub-ledger (the part of cashBalance that
 *   came from game profits). Displayed Stake = cashBalance − winnings.
 *   Invariant: 0 <= winnings <= cashBalance, enforced by clampWinnings.
 * Players never see the rate, the allowance, or the exception: no
 * max-win labels anywhere player-facing; a capped payout is returned
 * silently as the credited amount.
 */

export async function getWinRate(fiatCurrency: string): Promise<number | null> {
  try {
    const row = await prisma.winRate.findUnique({ where: { currency: fiatCurrency } });
    return row ? dec(row.ratePct) : null;
  } catch {
    return null;
  }
}

export async function getWinException(fiatCurrency: string): Promise<number | null> {
  try {
    const row = await prisma.winException.findUnique({ where: { currency: fiatCurrency } });
    return row ? dec(row.chancePct) : null;
  } catch {
    return null;
  }
}

/** Top a user's win allowance up by deposit × rate in force at
 * deposit time. Deposits made while the rate is OFF create nothing. */
export async function topUpAllowance(tx: Prisma.TransactionClient, userId: string, fiatCurrency: string, depositAmount: number): Promise<void> {
  const rate = await getWinRate(fiatCurrency);
  if (rate === null || rate <= 0) return;
  const topUp = round2((depositAmount * rate) / 100);
  if (topUp <= 0) return;
  await tx.winAllowance.upsert({
    where: { userId_fiatCurrency: { userId, fiatCurrency } },
    create: { userId, fiatCurrency, remaining: topUp },
    update: { remaining: { increment: topUp } },
  });
}

/**
 * Credit a cash win's profit inside the settle transaction. Returns
 * the credited profit (possibly capped) and whether the exception
 * bypass applied. Updates WinAllowance + WinWallet atomically.
 * Call ONLY for cash games with profit > 0.
 */
export async function creditWinProfit(
  tx: Prisma.TransactionClient,
  userId: string,
  fiatCurrency: string,
  profit: number,
): Promise<{ credited: number; bypassed: boolean }> {
  if (profit <= 0) return { credited: 0, bypassed: false };
  const rate = await getWinRate(fiatCurrency);
  if (rate === null) {
    // No cap — full profit lands in Winnings.
    await tx.winWallet.upsert({
      where: { userId },
      create: { userId, fiatCurrency, winnings: round2(profit) },
      update: { winnings: { increment: round2(profit) } },
    });
    return { credited: round2(profit), bypassed: false };
  }
  // Exception roll: chance% of wins bypass the cap entirely.
  const exception = await getWinException(fiatCurrency);
  if (exception !== null && exception > 0 && randomInt(0, 10000) < Math.round(exception * 100)) {
    await tx.winWallet.upsert({
      where: { userId },
      create: { userId, fiatCurrency, winnings: round2(profit) },
      update: { winnings: { increment: round2(profit) } },
    });
    return { credited: round2(profit), bypassed: true };
  }
  const allowance = await tx.winAllowance.findUnique({ where: { userId_fiatCurrency: { userId, fiatCurrency } } });
  const remaining = allowance ? dec(allowance.remaining) : 0;
  const credited = round2(Math.min(profit, remaining));
  if (credited > 0) {
    await tx.winAllowance.update({ where: { userId_fiatCurrency: { userId, fiatCurrency } }, data: { remaining: round2(remaining - credited) } });
    await tx.winWallet.upsert({
      where: { userId },
      create: { userId, fiatCurrency, winnings: credited },
      update: { winnings: { increment: credited } },
    });
  }
  return { credited, bypassed: false };
}

/** Clamp Winnings to [0, cashBalance] after a cash debit (settle loss,
 * convert, admin adjust). Call inside the same transaction. */
export async function clampWinnings(tx: Prisma.TransactionClient, userId: string, cashBalance: number): Promise<void> {
  try {
    const ww = await tx.winWallet.findUnique({ where: { userId } });
    if (!ww) return;
    const winnings = dec(ww.winnings);
    if (winnings > cashBalance) {
      await tx.winWallet.update({ where: { userId }, data: { winnings: round2(Math.max(0, cashBalance)) } });
    }
  } catch { /* no WinWallet table — nothing to clamp */ }
}
