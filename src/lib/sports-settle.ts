import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { dec, round2, toDecimal } from "./money";
import { combinations, binom, syncMatchFromFeed } from "./sports";
import { creditWinProfit, clampWinnings } from "./win-logic";

/**
 * Sportsbook settlement — the ONLY path that credits sportsbook winnings
 * to a cash balance. Reads real results from the ESPN feed (via
 * syncMatchFromFeed, which refreshes each leg's match snapshot), decides
 * every leg, then settles the bet in one transaction per bet:
 *   single   — won: stake x odd; lost: 0; void: stake refunded.
 *   multiple — any leg lost: 0. Otherwise stake x product of the won
 *              legs' odds (void legs count as 1.00); all void: refund.
 *   system   — void legs drop out and the system re-forms over the
 *              remaining legs (n' = n - voids). Won when >= k legs won:
 *              payout = stake x (sum of the winning k-combos' products)
 *              / C(n', k). Fewer than k legs left: whole bet void,
 *              stake refunded. Lost when < k legs won: 0.
 * A win's PROFIT goes through creditWinProfit (the same helper the
 * casino uses): with no owner win-rate set the full profit lands in
 * Winnings; with a rate set the same cap + exception rules apply and
 * the credited payout is the stake + the credited profit — the bet is
 * still marked won, with the credited amount as its payout.
 * A bet settles only when EVERY leg is decided; anything still
 * UPCOMING or LIVE stays open.
 */

export interface SettleSummary {
  checked: number;
  settled: number;
  won: number;
  lost: number;
  void: number;
  stillOpen: number;
  credited: number;
  results: { betId: string; userId: string; status: string; payout: number }[];
}

type LegOutcome = "won" | "lost" | "void" | "open";

function legOutcome(
  selection: string,
  scoreHome: number | null,
  scoreAway: number | null,
  matchStatus: string,
): LegOutcome {
  if (matchStatus === "CANCELLED") return "void";
  if (matchStatus !== "COMPLETED") return "open";
  if (scoreHome == null || scoreAway == null) return "open";
  const winner = scoreHome > scoreAway ? "home" : scoreHome < scoreAway ? "away" : "draw";
  return selection === winner ? "won" : "lost";
}

export async function settleOpenBets(opts?: { betId?: string }): Promise<SettleSummary> {
  const bets = await prisma.sportBet.findMany({
    where: { status: "open", ...(opts?.betId ? { id: opts.betId } : {}) },
    include: { legs: { include: { match: true } } },
    orderBy: { createdAt: "asc" },
    take: 200,
  });
  const summary: SettleSummary = { checked: bets.length, settled: 0, won: 0, lost: 0, void: 0, stillOpen: 0, credited: 0, results: [] };

  for (const bet of bets) {
    // Refresh every leg's match from the live feed first.
    const outcomes: { legId: string; outcome: LegOutcome; scoreHome: number | null; scoreAway: number | null }[] = [];
    let anyOpen = false;
    for (const leg of bet.legs) {
      const row = await syncMatchFromFeed(leg.matchId).catch(() => null);
      const status = row?.status ?? leg.match.status;
      const sh = row?.scoreHome ?? leg.match.scoreHome ?? null;
      const sa = row?.scoreAway ?? leg.match.scoreAway ?? null;
      const outcome = legOutcome(leg.selection, sh, sa, status);
      if (outcome === "open") anyOpen = true;
      outcomes.push({ legId: leg.id, outcome, scoreHome: sh, scoreAway: sa });
    }
    if (anyOpen) {
      summary.stillOpen++;
      continue;
    }

    const stake = dec(bet.stake);
    const legById = new Map(bet.legs.map((l) => [l.id, l]));
    const wonOdds = outcomes.filter((o) => o.outcome === "won").map((o) => dec(legById.get(o.legId)!.odd));
    const voidCount = outcomes.filter((o) => o.outcome === "void").length;
    const lostCount = outcomes.filter((o) => o.outcome === "lost").length;
    const wonCount = wonOdds.length;

    let status: "won" | "lost" | "void";
    let payout = 0;
    if (bet.type === "single") {
      if (outcomes[0].outcome === "won") { status = "won"; payout = round2(stake * wonOdds[0]); }
      else if (outcomes[0].outcome === "void") { status = "void"; payout = stake; }
      else { status = "lost"; payout = 0; }
    } else if (bet.type === "multiple") {
      if (lostCount > 0) { status = "lost"; payout = 0; }
      else if (voidCount === outcomes.length) { status = "void"; payout = stake; }
      else { status = "won"; payout = round2(stake * wonOdds.reduce((p, o) => p * o, 1)); }
    } else {
      // system
      const k = bet.systemK ?? 2;
      const remaining = bet.legs.length - voidCount;
      if (remaining < k) { status = "void"; payout = stake; }
      else if (wonCount < k) { status = "lost"; payout = 0; }
      else {
        status = "won";
        const combos = combinations(wonOdds, k);
        const denom = binom(remaining, k);
        const sum = combos.reduce((acc, c) => acc + c.reduce((p, o) => p * o, 1), 0);
        payout = round2((stake * sum) / denom);
      }
    }

    const settled = await prisma.$transaction(async (tx) => {
      for (const o of outcomes) {
        await tx.sportBetLeg.update({
          where: { id: o.legId },
          data: { status: o.outcome, scoreHome: o.scoreHome, scoreAway: o.scoreAway },
        });
      }
      // Profit through the shared win helper (cap/exception aware).
      let creditedPayout = payout;
      if (status === "won" && payout > stake) {
        const { credited } = await creditWinProfit(tx, bet.userId, bet.fiatCurrency, round2(payout - stake));
        creditedPayout = round2(stake + credited);
      }
      if (creditedPayout > 0) {
        const user = await tx.user.findUnique({ where: { id: bet.userId } });
        if (user) {
          const newCash = round2(dec(user.cashBalance) + creditedPayout);
          await tx.user.update({
            where: { id: bet.userId },
            data: { cashBalance: new Prisma.Decimal(newCash.toFixed(2)) },
          });
          await clampWinnings(tx, bet.userId, newCash);
        }
      }
      const updated = await tx.sportBet.update({
        where: { id: bet.id },
        data: { status, payout: toDecimal(creditedPayout), settledAt: new Date() },
      });
      return { updated };
    });

    summary.settled++;
    summary[status]++;
    summary.credited = round2(summary.credited + dec(settled.updated.payout ?? 0));
    summary.results.push({ betId: bet.id, userId: bet.userId, status, payout: dec(settled.updated.payout ?? 0) });
  }
  return summary;
}

/**
 * Cash out an open bet early (My Bets button).
 * Value rule (no invented margin, no invented fee):
 *   single/multiple — stake x the product of the odds of the legs
 *     already WON. Undecided legs are forfeited. A multiple with any
 *     leg LOST is dead (409). No leg decided yet: the value is the
 *     stake itself.
 *   system — only combinations fully inside the already-WON legs pay:
 *     value = stake x (sum of the winning k-combos' products) /
 *     C(decided non-void legs, k). Fewer than k legs won: 409.
 * A bet whose legs are ALL decided is not cashed out — it settles
 * (409 "already decided"). The credited value goes through
 * creditWinProfit like a win; the bet is marked "cashed-out" with the
 * credited value as its payout.
 */
export async function cashOutSportBet(userId: string, betId: string) {
  const bet = await prisma.sportBet.findUnique({
    where: { id: betId },
    include: { legs: { include: { match: true } } },
  });
  if (!bet) throw new Error("Bet not found");
  if (bet.userId !== userId) throw new Error("That bet is not yours");
  if (bet.status !== "open") throw new Error(`Bet is already ${bet.status}`);

  const outcomes: { legId: string; outcome: LegOutcome; scoreHome: number | null; scoreAway: number | null }[] = [];
  for (const leg of bet.legs) {
    const row = await syncMatchFromFeed(leg.matchId).catch(() => null);
    const status = row?.status ?? leg.match.status;
    const sh = row?.scoreHome ?? leg.match.scoreHome ?? null;
    const sa = row?.scoreAway ?? leg.match.scoreAway ?? null;
    outcomes.push({ legId: leg.id, outcome: legOutcome(leg.selection, sh, sa, status), scoreHome: sh, scoreAway: sa });
  }
  const openCount = outcomes.filter((o) => o.outcome === "open").length;
  if (openCount === 0) throw new Error("All legs are decided — this bet settles instead of cashing out");
  const legById = new Map(bet.legs.map((l) => [l.id, l]));
  const wonOdds = outcomes.filter((o) => o.outcome === "won").map((o) => dec(legById.get(o.legId)!.odd));
  const lostCount = outcomes.filter((o) => o.outcome === "lost").length;
  const voidCount = outcomes.filter((o) => o.outcome === "void").length;
  const stake = dec(bet.stake);

  let value: number;
  if (bet.type === "single" || bet.type === "multiple") {
    if (bet.type === "multiple" && lostCount > 0) throw new Error("A leg has lost — there is no cash-out value");
    if (bet.type === "single" && lostCount > 0) throw new Error("The leg has lost — there is no cash-out value");
    value = round2(stake * wonOdds.reduce((p, o) => p * o, 1));
  } else {
    const k = bet.systemK ?? 2;
    if (wonOdds.length < k) throw new Error("Not enough legs won yet for a cash-out value");
    const decidedNonVoid = bet.legs.length - voidCount - openCount;
    const denom = binom(decidedNonVoid, k);
    if (denom <= 0) throw new Error("No cash-out value yet");
    const combos = combinations(wonOdds, k);
    const sum = combos.reduce((acc, c) => acc + c.reduce((p, o) => p * o, 1), 0);
    value = round2((stake * sum) / denom);
  }
  if (value <= 0) throw new Error("No cash-out value yet");

  const settled = await prisma.$transaction(async (tx) => {
    for (const o of outcomes) {
      await tx.sportBetLeg.update({
        where: { id: o.legId },
        data: { status: o.outcome, scoreHome: o.scoreHome, scoreAway: o.scoreAway },
      });
    }
    let creditedValue = value;
    if (value > stake) {
      const { credited } = await creditWinProfit(tx, bet.userId, bet.fiatCurrency, round2(value - stake));
      creditedValue = round2(stake + credited);
    }
    const user = await tx.user.findUnique({ where: { id: bet.userId } });
    if (user) {
      const newCash = round2(dec(user.cashBalance) + creditedValue);
      await tx.user.update({
        where: { id: bet.userId },
        data: { cashBalance: new Prisma.Decimal(newCash.toFixed(2)) },
      });
      await clampWinnings(tx, bet.userId, newCash);
    }
    return tx.sportBet.update({
      where: { id: bet.id },
      data: { status: "cashed-out", payout: toDecimal(creditedValue), settledAt: new Date() },
    });
  });
  return settled;
}
