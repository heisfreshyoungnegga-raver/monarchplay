import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { dec, round2 } from "@/lib/money";
import { getGame } from "@/lib/games";

/**
 * GET /api/owner/jackpots — all jackpots. POST — create one (seed
 * amount + contribution %, game slug or "all") or toggle active.
 * Pots are seeded at seedAmount; contributions accrue from play at
 * contributionPct of stakes. No invented pots — only rows here.
 */
export async function GET() {
  try {
    await requireRole("owner");
    const rows = await prisma.jackpot.findMany({ orderBy: { createdAt: "desc" }, include: { pot: { select: { pot: true } } } });
    return ok({
      jackpots: rows.map((j) => ({
        id: j.id, name: j.name, gameSlug: j.gameSlug, seedAmount: dec(j.seedAmount),
        contributionPct: dec(j.contributionPct), currentPot: dec(j.pot?.pot ?? j.seedAmount),
        active: j.active, createdAt: j.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireRole("owner");
    const body = await readJson<{ name?: string; gameSlug?: string; seedAmount?: number; contributionPct?: number; id?: string; active?: boolean }>(req);
    if (!body) return fail("Invalid JSON body");
    if (body.id !== undefined) {
      // Toggle an existing jackpot.
      const row = await prisma.jackpot.findUnique({ where: { id: body.id } });
      if (!row) return fail("Jackpot not found", 404);
      const updated = await prisma.jackpot.update({ where: { id: body.id }, data: { active: body.active ?? !row.active } });
      await prisma.auditLog.create({ data: { actorId: user.id, action: "jackpot.toggle", targetId: row.id, detail: `${row.name}: active=${updated.active}` } });
      return ok({ id: updated.id, active: updated.active });
    }
    const name = (body.name ?? "").trim();
    if (!name) return fail("Name is required", 400);
    const gameSlug = body.gameSlug ?? "all";
    if (gameSlug !== "all" && !getGame(gameSlug)) return fail("Unknown game slug", 400);
    const seed = Number(body.seedAmount ?? 0);
    if (!Number.isFinite(seed) || seed < 0) return fail("seedAmount must be >= 0", 400);
    const pct = Number(body.contributionPct ?? 1);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) return fail("contributionPct must be 0–100", 400);
    const created = await prisma.$transaction(async (tx) => {
      const j = await tx.jackpot.create({
        data: { name, gameSlug, seedAmount: round2(seed), contributionPct: round2(pct), currentPot: round2(seed), active: true, createdBy: user.id },
      });
      await tx.jackpotPot.create({ data: { jackpotId: j.id, pot: round2(seed) } });
      await tx.auditLog.create({ data: { actorId: user.id, action: "jackpot.create", targetId: j.id, detail: `${name} seeded GH₵ ${round2(seed).toFixed(2)}` } });
      return j;
    });
    return ok({ id: created.id, name: created.name, gameSlug: created.gameSlug, currentPot: round2(seed) }, 201);
  } catch (err) {
    return toErrorResponse(err);
  }
}
