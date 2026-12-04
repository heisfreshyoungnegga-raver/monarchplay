import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";

/**
 * GET /api/account/limits — my own play limits (self-exclusion +
 * reality check). POST sets self-exclusion (until a date, with a
 * reason) and the reality-check interval. Admin-set caps (max stake,
 * daily deposit/loss) are read-only here — an admin sets those.
 */
export async function GET() {
  try {
    const user = await requireAuth();
    const limits = await prisma.playerLimit.findUnique({ where: { userId: user.id } });
    return ok({
      limits: limits
        ? {
            maxStake: limits.maxStake != null ? Number(limits.maxStake) : null,
            maxDepositPerDay: limits.maxDepositPerDay != null ? Number(limits.maxDepositPerDay) : null,
            maxLossPerDay: limits.maxLossPerDay != null ? Number(limits.maxLossPerDay) : null,
            coolOffUntil: limits.coolOffUntil?.toISOString() ?? null,
            selfExcludedUntil: limits.selfExcludedUntil?.toISOString() ?? null,
            selfExclusionReason: limits.selfExclusionReason ?? null,
            realityCheckMinutes: limits.realityCheckMinutes,
          }
        : null,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireAuth();
    const body = await readJson<{ selfExcludedUntil?: string | null; selfExclusionReason?: string; realityCheckMinutes?: number }>(req);
    if (!body) return fail("Invalid JSON body");
    const data: { selfExcludedUntil?: Date | null; selfExclusionReason?: string | null; realityCheckMinutes?: number } = {};
    if (body.selfExcludedUntil !== undefined) {
      if (body.selfExcludedUntil === null) { data.selfExcludedUntil = null; data.selfExclusionReason = null; }
      else {
        const until = new Date(body.selfExcludedUntil);
        if (Number.isNaN(until.getTime()) || until.getTime() <= Date.now()) return fail("Self-exclusion date must be in the future", 400);
        data.selfExcludedUntil = until;
        data.selfExclusionReason = (body.selfExclusionReason ?? "").trim() || "Self-exclusion";
      }
    }
    if (body.realityCheckMinutes !== undefined) {
      const mins = Number(body.realityCheckMinutes);
      if (!Number.isInteger(mins) || mins < 0 || mins > 480) return fail("Reality check must be 0–480 minutes", 400);
      data.realityCheckMinutes = mins;
    }
    const limits = await prisma.playerLimit.upsert({
      where: { userId: user.id },
      create: { userId: user.id, updatedBy: user.id, ...data },
      update: { ...data, updatedBy: user.id },
    });
    return ok({ ok: true, selfExcludedUntil: limits.selfExcludedUntil?.toISOString() ?? null, realityCheckMinutes: limits.realityCheckMinutes });
  } catch (err) {
    return toErrorResponse(err);
  }
}
