import { prisma } from "./prisma";
import { dec } from "./money";
import { getGame } from "./games";

/**
 * Transaction ledger — one merged, newest-first list of every money
 * movement, built ONLY from rows the tables actually hold:
 *   deposit    — DepositEvent (cash in, method, commission)
 *   bet        — GameResult (one row per round: stake out, payout in, net)
 *   withdrawal — Withdrawal (approved = cash out; pending counts 0 — the
 *                debit happens on final approval, never at request time)
 *   adjustment — BalanceAdjustment (admin credit/debit, with reason)
 * No numbers are invented.
 */
export type LedgerType = "deposit" | "bet" | "withdrawal" | "adjustment";

export interface LedgerRow {
  id: string;
  type: LedgerType;
  userId: string;
  userName: string;
  amount: number;
  currency: string;
  detail: string;
  createdAt: string;
}

export async function getLedger(opts: { userId?: string; limit?: number } = {}): Promise<LedgerRow[]> {
  const limit = opts.limit ?? 50;
  const [deposits, results, withdrawals, adjustments, users] = await Promise.all([
    prisma.depositEvent.findMany({ where: opts.userId ? { userId: opts.userId } : undefined, orderBy: { createdAt: "desc" }, take: limit }),
    prisma.gameResult.findMany({ where: opts.userId ? { userId: opts.userId } : undefined, orderBy: { createdAt: "desc" }, take: limit }),
    prisma.withdrawal.findMany({ where: opts.userId ? { userId: opts.userId } : undefined, orderBy: { createdAt: "desc" }, take: limit }),
    prisma.balanceAdjustment.findMany({ where: opts.userId ? { userId: opts.userId } : undefined, orderBy: { createdAt: "desc" }, take: limit }),
    prisma.user.findMany({ select: { id: true, name: true } }),
  ]);
  const names = new Map(users.map((u) => [u.id, u.name]));
  const rows: LedgerRow[] = [
    ...deposits.map((d) => ({ id: d.id, type: "deposit" as const, userId: d.userId, userName: names.get(d.userId) ?? "—", amount: dec(d.amount), currency: d.fiatCurrency, detail: `Deposit via ${d.method}`, createdAt: d.createdAt.toISOString() })),
    ...results.map((r) => ({ id: r.id, type: "bet" as const, userId: r.userId, userName: names.get(r.userId) ?? "—", amount: round2(dec(r.payout) - dec(r.stake)), currency: r.fiatCurrency, detail: `${getGame(r.game)?.name ?? r.game} — stake ${dec(r.stake)}, payout ${dec(r.payout)}`, createdAt: r.createdAt.toISOString() })),
    ...withdrawals.map((w) => ({ id: w.id, type: "withdrawal" as const, userId: w.userId, userName: names.get(w.userId) ?? "—", amount: w.status === "approved" ? -dec(w.amount) : 0, currency: w.fiatCurrency, detail: `Withdrawal ${w.status} via ${w.method}`, createdAt: w.createdAt.toISOString() })),
    ...adjustments.map((a) => ({ id: a.id, type: "adjustment" as const, userId: a.userId, userName: names.get(a.userId) ?? "—", amount: dec(a.amount), currency: "GHS", detail: a.reason ?? "Balance adjustment", createdAt: a.createdAt.toISOString() })),
  ];
  rows.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return rows.slice(0, limit);
}

function round2(n: number): number { return Math.round((n + Number.EPSILON) * 100) / 100; }
