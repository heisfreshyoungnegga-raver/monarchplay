import { prisma } from "./prisma";
import { dec } from "./money";
import { getGame } from "./games";

/**
 * Transaction ledger — one merged, newest-first list of every money
 * movement, built ONLY from rows the tables actually hold:
 *   deposit    — DepositEvent (cash in, method, commission)
 *   bet        — GameResult (one row per round: stake out, payout in, net)
 *   sport_bet  — SportBet (one row per bet: net = payout - stake once
 *                settled, -stake while open)
 *   withdrawal — Withdrawal (approved = cash out; pending counts 0 — the
 *                debit happens on final approval, never at request time)
 *   adjustment — BalanceAdjustment (admin credit/debit, with reason)
 * No numbers are invented.
 */
export type LedgerType = "deposit" | "bet" | "sport_bet" | "withdrawal" | "adjustment";

export interface LedgerRow {
  id: string;
  type: LedgerType;
  userId: string;
  userName: string;
  amount: number;
  currency: string;
  detail: string;
  createdAt: string;
  // Account-page shape helpers (wallet/history maps these into `items`):
  // the wallet the row touches + which way the money moved.
  wallet: "cash" | "coins";
  direction: "credit" | "debit";
}

export async function getLedger(opts: { userId?: string; limit?: number } = {}): Promise<LedgerRow[]> {
  const limit = opts.limit ?? 50;
  const [deposits, results, sportBets, withdrawals, adjustments, users] = await Promise.all([
    prisma.depositEvent.findMany({ where: opts.userId ? { userId: opts.userId } : undefined, orderBy: { createdAt: "desc" }, take: limit }),
    prisma.gameResult.findMany({ where: opts.userId ? { userId: opts.userId } : undefined, orderBy: { createdAt: "desc" }, take: limit }),
    prisma.sportBet.findMany({ where: opts.userId ? { userId: opts.userId } : undefined, orderBy: { createdAt: "desc" }, take: limit }).catch(() => []),
    prisma.withdrawal.findMany({ where: opts.userId ? { userId: opts.userId } : undefined, orderBy: { createdAt: "desc" }, take: limit }),
    prisma.balanceAdjustment.findMany({ where: opts.userId ? { userId: opts.userId } : undefined, orderBy: { createdAt: "desc" }, take: limit }),
    prisma.user.findMany({ select: { id: true, name: true } }),
  ]);
  const names = new Map(users.map((u) => [u.id, u.name]));
  const rows: LedgerRow[] = [
    ...deposits.map((d) => ({ id: d.id, type: "deposit" as const, userId: d.userId, userName: names.get(d.userId) ?? "—", amount: dec(d.amount), currency: d.fiatCurrency, detail: `Deposit via ${d.method}`, createdAt: d.createdAt.toISOString(), wallet: "cash" as const, direction: "credit" as const })),
    ...results.map((r) => {
      const net = round2(dec(r.payout) - dec(r.stake));
      return { id: r.id, type: "bet" as const, userId: r.userId, userName: names.get(r.userId) ?? "—", amount: net, currency: r.fiatCurrency, detail: `${getGame(r.game)?.name ?? r.game} — stake ${dec(r.stake)}, payout ${dec(r.payout)}`, createdAt: r.createdAt.toISOString(), wallet: (r.currency === "coins" ? "coins" : "cash") as "cash" | "coins", direction: (net >= 0 ? "credit" : "debit") as "credit" | "debit" };
    }),
    ...sportBets.map((b) => {
      const settled = b.status !== "open";
      const net = round2((settled ? dec(b.payout ?? 0) : 0) - dec(b.stake));
      return { id: b.id, type: "sport_bet" as const, userId: b.userId, userName: names.get(b.userId) ?? "—", amount: net, currency: b.fiatCurrency, detail: settled ? `Sports bet (${b.type}) — stake ${dec(b.stake)}, payout ${dec(b.payout ?? 0)}` : `Sports bet (${b.type}) — stake ${dec(b.stake)} (open)`, createdAt: b.createdAt.toISOString(), wallet: "cash" as const, direction: (net >= 0 ? "credit" : "debit") as "credit" | "debit" };
    }),
    ...withdrawals.map((w) => ({ id: w.id, type: "withdrawal" as const, userId: w.userId, userName: names.get(w.userId) ?? "—", amount: w.status === "approved" ? -dec(w.amount) : 0, currency: w.fiatCurrency, detail: `Withdrawal ${w.status} via ${w.method}`, createdAt: w.createdAt.toISOString(), wallet: "cash" as const, direction: "debit" as const })),
    ...adjustments.map((a) => {
      const signed = a.direction === "debit" ? -dec(a.amount) : dec(a.amount);
      return { id: a.id, type: "adjustment" as const, userId: a.userId, userName: names.get(a.userId) ?? "—", amount: signed, currency: "GHS", detail: a.reason ?? "Balance adjustment", createdAt: a.createdAt.toISOString(), wallet: (a.wallet === "coins" ? "coins" : "cash") as "cash" | "coins", direction: (a.direction === "debit" ? "debit" : "credit") as "credit" | "debit" };
    }),
  ];
  rows.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return rows.slice(0, limit);
}

function round2(n: number): number { return Math.round((n + Number.EPSILON) * 100) / 100; }
