import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ok, toErrorResponse } from "@/lib/http";
import { dec, round2 } from "@/lib/money";
import { getGame } from "@/lib/games";

/**
 * GET /api/owner/analytics?from=&to=&currency=GHS — income vs losses
 * per fiat, UTC days (default this month through today, max 92 days).
 * netPosition = deposits − payouts out — cash flow, NEVER labelled
 * profit. ggrCash = cash stakes − cash payouts.
 */
export async function GET(req: Request) {
  try {
    await requireRole("owner");
    const params = new URL(req.url).searchParams;
    const fiatCurrency = params.get("currency") ?? "GHS";
    const today = new Date().toISOString().slice(0, 10);
    const firstOfMonth = `${today.slice(0, 7)}-01`;
    const from = params.get("from") ?? firstOfMonth;
    const to = params.get("to") ?? today;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return ok({ error: "from/to must be YYYY-MM-DD" }, 400);
    const start = new Date(`${from}T00:00:00.000Z`);
    const end = new Date(`${to}T23:59:59.999Z`);
    if (end.getTime() - start.getTime() > 92 * 24 * 60 * 60 * 1000) return ok({ error: "Range is too long (max 92 days)" }, 400);

    const [deposits, results, withdrawals] = await Promise.all([
      prisma.depositEvent.findMany({ where: { fiatCurrency, createdAt: { gte: start, lte: end } }, select: { amount: true, createdAt: true } }),
      prisma.gameResult.findMany({ where: { fiatCurrency, createdAt: { gte: start, lte: end } }, select: { game: true, currency: true, stake: true, payout: true, createdAt: true } }),
      prisma.withdrawal.findMany({ where: { fiatCurrency, status: "approved", createdAt: { gte: start, lte: end } }, select: { amount: true, createdAt: true } }),
    ]);
    const dayKey = (d: Date) => d.toISOString().slice(0, 10);
    const dailyMap = new Map<string, { deposits: number; depositsCount: number; payoutsOut: number; gamePayouts: number; ggr: number }>();
    const touch = (date: string) => {
      const e = dailyMap.get(date) ?? { deposits: 0, depositsCount: 0, payoutsOut: 0, gamePayouts: 0, ggr: 0 };
      dailyMap.set(date, e);
      return e;
    };
    for (const d of deposits) { const e = touch(dayKey(d.createdAt)); e.deposits = round2(e.deposits + dec(d.amount)); e.depositsCount++; }
    const gamePayouts = round2(results.filter((r) => r.currency === "cash").reduce((s, r) => s + dec(r.payout), 0));
    const gameStakes = round2(results.filter((r) => r.currency === "cash").reduce((s, r) => s + dec(r.stake), 0));
    for (const r of results) {
      if (r.currency !== "cash") continue;
      const e = touch(dayKey(r.createdAt));
      e.gamePayouts = round2(e.gamePayouts + dec(r.payout));
      e.ggr = round2(e.ggr + dec(r.stake) - dec(r.payout));
    }
    const paidOut = round2(withdrawals.reduce((s, w) => s + dec(w.amount), 0));
    for (const w of withdrawals) { const e = touch(dayKey(w.createdAt)); e.payoutsOut = round2(e.payoutsOut + dec(w.amount)); }
    for (const e of dailyMap.values()) e.payoutsOut = round2(e.payoutsOut + e.gamePayouts);
    const daily = [...dailyMap.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, e]) => ({
      date, deposits: e.deposits, depositsCount: e.depositsCount,
      payoutsOut: e.payoutsOut, net: round2(e.deposits - e.payoutsOut), ggr: e.ggr,
    }));
    const totals = {
      deposits: round2(deposits.reduce((s, d) => s + dec(d.amount), 0)),
      depositsCount: deposits.length,
      paidOut,
      paidOutCount: withdrawals.length,
      gamePayouts,
      ggrCash: round2(gameStakes - gamePayouts),
      netPosition: round2(deposits.reduce((s, d) => s + dec(d.amount), 0) - paidOut - gamePayouts),
    };
    const hourly = Array.from({ length: 24 }, (_, h) => ({ hour: h, deposits: 0, count: 0 }));
    for (const d of deposits) { const h = d.createdAt.getUTCHours(); hourly[h].deposits = round2(hourly[h].deposits + dec(d.amount)); hourly[h].count++; }
    const bestDay = daily.reduce((best, d) => (d.deposits > (best?.deposits ?? 0) ? d : best), null as { date: string; deposits: number } | null);
    // Previous period of the same length, for the trend.
    const lenDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1);
    const prevEnd = new Date(start.getTime() - 1000);
    const prevStart = new Date(start.getTime() - lenDays * 24 * 60 * 60 * 1000);
    const prevDeposits = await prisma.depositEvent.aggregate({
      where: { fiatCurrency, createdAt: { gte: prevStart, lte: prevEnd } },
      _sum: { amount: true },
    });
    const prevTotal = dec(prevDeposits._sum.amount);
    const depositsPct = prevTotal > 0 ? round2(((totals.deposits - prevTotal) / prevTotal) * 100) : null;
    const byGame = new Map<string, { game: string; name: string; rounds: number; stakes: number; payouts: number }>();
    for (const r of results) {
      const e = byGame.get(r.game) ?? { game: r.game, name: getGame(r.game)?.name ?? r.game, rounds: 0, stakes: 0, payouts: 0 };
      e.rounds++;
      e.stakes = round2(e.stakes + dec(r.stake));
      e.payouts = round2(e.payouts + dec(r.payout));
      byGame.set(r.game, e);
    }
    const byGameCash = [...byGame.values()].filter((g) => results.some((r) => r.game === g.game && r.currency === "cash")).map((g) => ({ ...g, ggr: round2(g.stakes - g.payouts) }));
    const byGameCoins = [...byGame.values()].filter((g) => results.some((r) => r.game === g.game && r.currency === "coins")).map((g) => ({ ...g, ggr: round2(g.stakes - g.payouts) }));
    return ok({
      from, to, fiatCurrency, totals, daily, hourly,
      bestDay: bestDay ? { date: bestDay.date, deposits: bestDay.deposits } : null,
      trend: { depositsPct, payoutsPct: null, direction: depositsPct === null ? "new" : depositsPct >= 0 ? "rising" : "falling" },
      byGameCash, byGameCoins,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
