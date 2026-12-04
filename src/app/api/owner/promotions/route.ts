import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { dec, round2 } from "@/lib/money";

/**
 * GET /api/owner/promotions — all promotions with grant counts.
 * POST — create one (deposit_match | free_coins | cashback).
 * No wagering requirements anywhere (there is no wagering system).
 */
export async function GET() {
  try {
    await requireRole("owner");
    const rows = await prisma.promotion.findMany({ orderBy: { createdAt: "desc" }, include: { _count: { select: { grants: true } } } });
    return ok({
      promotions: rows.map((p) => ({
        id: p.id, name: p.name, type: p.type, percent: dec(p.percent),
        cap: p.cap != null ? dec(p.cap) : null, coinAmount: p.coinAmount, trigger: p.trigger,
        startAt: p.startAt.toISOString(), endAt: p.endAt?.toISOString() ?? null,
        targetAdminId: p.targetAdminId, active: p.active, grants: p._count.grants,
        createdAt: p.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireRole("owner");
    const body = await readJson<{
      name?: string; type?: string; percent?: number; cap?: number | null; coinAmount?: number | null;
      trigger?: string | null; startAt?: string; endAt?: string | null; targetAdminId?: string | null; active?: boolean;
    }>(req);
    if (!body) return fail("Invalid JSON body");
    const name = (body.name ?? "").trim();
    if (!name) return fail("Name is required", 400);
    if (!["deposit_match", "free_coins", "cashback"].includes(body.type ?? "")) return fail('type must be "deposit_match", "free_coins" or "cashback"', 400);
    const type = body.type!;
    const percent = Number(body.percent ?? 0);
    if (!Number.isFinite(percent) || percent < 0 || percent > 100) return fail("percent must be 0–100", 400);
    if (type === "free_coins") {
      if (!body.coinAmount || body.coinAmount <= 0) return fail("coinAmount is required for free_coins", 400);
      if (!["signup", "first_deposit"].includes(body.trigger ?? "")) return fail('trigger must be "signup" or "first_deposit" for free_coins', 400);
    }
    const startAt = body.startAt ? new Date(body.startAt) : new Date();
    if (Number.isNaN(startAt.getTime())) return fail("Bad startAt", 400);
    const endAt = body.endAt ? new Date(body.endAt) : null;
    if (endAt && Number.isNaN(endAt.getTime())) return fail("Bad endAt", 400);
    if (body.targetAdminId) {
      const admin = await prisma.user.findUnique({ where: { id: body.targetAdminId }, select: { id: true, role: true } });
      if (!admin || admin.role !== "admin") return fail("Target admin not found", 404);
    }
    const created = await prisma.promotion.create({
      data: {
        name, type, percent: round2(percent),
        cap: body.cap != null ? round2(Number(body.cap)) : null,
        coinAmount: body.coinAmount ?? null, trigger: body.trigger ?? null,
        startAt, endAt, targetAdminId: body.targetAdminId ?? null,
        active: body.active ?? true, createdBy: user.id,
      },
    });
    await prisma.auditLog.create({ data: { actorId: user.id, action: "promotion.create", targetId: created.id, detail: `${name} (${type})` } });
    return ok({ id: created.id, name: created.name, type: created.type, percent: dec(created.percent) }, 201);
  } catch (err) {
    return toErrorResponse(err);
  }
}
