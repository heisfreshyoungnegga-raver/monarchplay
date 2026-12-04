import { prisma } from "./prisma";
import { dec, round2 } from "./money";

/**
 * Owner dashboard KPIs — shared by /api/owner/dashboard-stats and
 * /api/owner/command-center (which calls this in-process, never over
 * HTTP, so the session is never re-checked).
 */
export async function getDashboardStats(fiatCurrency: string, from: string, to: string) {
  const start = new Date(`${from}T00:00:00.000Z`);
  const end = new Date(`${to}T23:59:59.999Z`);
  const lenMs = end.getTime() - start.getTime();
  const prevStart = new Date(start.getTime() - lenMs - 1000);
  const prevEnd = new Date(start.getTime() - 1000);

  const [deposits, prevDeposits, results, prevResults, players, prevPlayers, recentDeposits, topAdminRows] = await Promise.all([
    prisma.depositEvent.findMany({ where: { fiatCurrency, createdAt: { gte: start, lte: end } }, select: { amount: true, createdAt: true, userId: true } }),
    prisma.depositEvent.findMany({ where: { fiatCurrency, createdAt: { gte: prevStart, lte: prevEnd } }, select: { amount: true } }),
    prisma.gameResult.findMany({ where: { fiatCurrency, currency: "cash", createdAt: { gte: start, lte: end } }, select: { stake: true, payout: true, userId: true, createdAt: true } }),
    prisma.gameResult.findMany({ where: { fiatCurrency, currency: "cash", createdAt: { gte: prevStart, lte: prevEnd } }, select: { stake: true, payout: true } }),
    prisma.gameResult.findMany({ where: { fiatCurrency, createdAt: { gte: start, lte: end } }, select: { userId: true } }),
    prisma.gameResult.findMany({ where: { fiatCurrency, createdAt: { gte: prevStart, lte: prevEnd } }, select: { userId: true } }),
    prisma.depositEvent.findMany({ where: { fiatCurrency }, orderBy: { createdAt: "desc" }, take: 7, include: { user: { select: { name: true } } } }),
    prisma.depositEvent.groupBy({ by: ["adminId"], where: { fiatCurrency, adminId: { not: null }, createdAt: { gte: start, lte: end } }, _sum: { amount: true, commission: true }, _count: { _all: true }, orderBy: { _sum: { amount: "desc" } }, take: 5 }),
  ]);
  const sum = (rows: { amount?: unknown }[]) => round2(rows.reduce((s, r) => s + dec(r.amount as never), 0));
  const depTotal = sum(deposits);
  const prevDepTotal = sum(prevDeposits);
  const ggr = round2(results.reduce((s, r) => s + dec(r.stake) - dec(r.payout), 0));
  const prevGgr = round2(prevResults.reduce((s, r) => s + dec(r.stake) - dec(r.payout), 0));
  const activePlayers = new Set([...deposits.map((d) => d.userId), ...players.map((p) => p.userId)]).size;
  const prevActivePlayers = new Set(prevPlayers.map((p) => p.userId)).size;
  const pct = (now: number, prev: number) => (prev > 0 ? round2(((now - prev) / prev) * 100) : null);
  const adminNames = await prisma.user.findMany({ where: { id: { in: topAdminRows.map((r) => r.adminId!) } }, select: { id: true, name: true } });
  const nameMap = new Map(adminNames.map((a) => [a.id, a.name]));
  const daily = new Map<string, { deposits: number; ggr: number }>();
  for (let d = new Date(start); d <= end; d = new Date(d.getTime() + 24 * 60 * 60 * 1000)) {
    daily.set(d.toISOString().slice(0, 10), { deposits: 0, ggr: 0 });
  }
  for (const dep of deposits) { const e = daily.get(dep.createdAt.toISOString().slice(0, 10)); if (e) e.deposits = round2(e.deposits + dec(dep.amount)); }
  for (const r of results) { const e = daily.get(r.createdAt.toISOString().slice(0, 10)); if (e) e.ggr = round2(e.ggr + dec(r.stake) - dec(r.payout)); }
  return {
    currency: fiatCurrency, from, to,
    kpis: {
      deposits: { value: depTotal, deltaPct: pct(depTotal, prevDepTotal), count: deposits.length },
      ggr: { value: ggr, deltaPct: pct(ggr, prevGgr) },
      activePlayers: { value: activePlayers, deltaPct: pct(activePlayers, prevActivePlayers) },
    },
    finChart: [...daily.entries()].map(([date, e]) => ({ date, deposits: e.deposits, ggr: e.ggr })),
    growthChart: [...daily.entries()].map(([date, e]) => ({ date, deposits: e.deposits })),
    activity: recentDeposits.map((d) => ({ id: d.id, kind: "deposit", amount: dec(d.amount), name: d.user.name, createdAt: d.createdAt.toISOString() })),
    deposits7d: recentDeposits.map((d) => ({ id: d.id, amount: dec(d.amount), name: d.user.name, createdAt: d.createdAt.toISOString() })),
    topAdmins: topAdminRows.map((r) => ({
      adminId: r.adminId, adminName: nameMap.get(r.adminId!) ?? "—",
      deposits: r._count._all, totalAmount: dec(r._sum.amount), totalCommission: dec(r._sum.commission),
    })),
  };
}
