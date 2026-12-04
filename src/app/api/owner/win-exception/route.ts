import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";

/**
 * POST /api/owner/win-exception — set (or clear) ONE random win
 * exception chance per fiat. That % of cash wins bypass the
 * win-allowance cap entirely (full natural profit, allowance not
 * drained). chancePct null = clear = OFF. Audit-logged (win.exception).
 * 503 when the WinException table is missing. Players never see it.
 */
export async function POST(req: Request) {
  try {
    const user = await requireRole("owner");
    const body = await readJson<{ currency?: string; chancePct?: number | null }>(req);
    if (!body) return fail("Invalid JSON body");
    const currency = (body.currency ?? "GHS").toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency)) return fail("Bad currency code", 400);
    if (body.chancePct === null || body.chancePct === undefined) {
      try { await prisma.winException.delete({ where: { currency } }); } catch { /* already OFF */ }
      await prisma.auditLog.create({ data: { actorId: user.id, action: "win.exception", detail: `${currency}: cleared (OFF)` } });
      return ok({ currency, winExceptionPct: null });
    }
    const chance = Number(body.chancePct);
    if (!Number.isFinite(chance) || chance <= 0 || chance > 100) return fail("chancePct must be > 0 and <= 100", 400);
    try {
      await prisma.winException.upsert({ where: { currency }, create: { currency, chancePct: chance }, update: { chancePct: chance } });
    } catch {
      return fail("WinException table is not set up yet — run the migration first", 503);
    }
    await prisma.auditLog.create({ data: { actorId: user.id, action: "win.exception", detail: `${currency}: ${chance}%` } });
    return ok({ currency, winExceptionPct: chance });
  } catch (err) {
    return toErrorResponse(err);
  }
}
