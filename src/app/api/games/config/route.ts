import { ALL_GAMES } from "@/lib/games";
import { prisma } from "@/lib/prisma";
import { ok } from "@/lib/http";

/** Game catalogue + owner overrides (GameConfig rows when they exist)
 * + the fixed deposit amount per fiat (the DepositModal locks to it). */
export async function GET() {
  let overrides: Record<string, { visible: boolean; killed: boolean; minBet: number | null; maxBet: number | null; maxMultiplier: number | null }> = {};
  try {
    const rows = await prisma.gameConfig.findMany();
    overrides = Object.fromEntries(rows.map((r) => [r.slug, { visible: r.visible, killed: r.killed, minBet: r.minBet ? Number(r.minBet) : null, maxBet: r.maxBet ? Number(r.maxBet) : null, maxMultiplier: r.maxMultiplier ? Number(r.maxMultiplier) : null }]));
  } catch { /* fresh DB without the table yet — catalogue rules apply */ }
  const fixed: Record<string, number> = {};
  try {
    const rows = await prisma.fixedDeposit.findMany();
    for (const r of rows) fixed[r.currency] = Number(r.amount);
  } catch { /* no table = no fixed amount */ }
  return ok({ games: ALL_GAMES.map((g) => ({ ...g, config: overrides[g.slug] ?? null })), fixedDepositAmount: fixed });
}
