import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";

/**
 * POST /api/owner/win-rate — set (or clear) ONE win rate per fiat.
 * A deposit of D creates a win allowance of D × rate%. ratePct null
 * = clear = OFF (winnings uncapped). Audit-logged (win.rate).
 * 503 when the WinRate table is missing. Players never see the rate.
 */
export async function POST(req: Request) {
  try {
    const user = await requireRole("owner");
    const body = await readJson<{ currency?: string; ratePct?: number | null }>(req);
    if (!body) return fail("Invalid JSON body");
    const currency = (body.currency ?? "GHS").toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency)) return fail("Bad currency code", 400);
    if (body.ratePct === null || body.ratePct === undefined) {
      try { await prisma.winRate.delete({ where: { currency } }); } catch { /* already OFF */ }
      await prisma.auditLog.create({ data: { actorId: user.id, action: "win.rate", detail: `${currency}: cleared (OFF)` } });
      return ok({ currency, winRatePct: null });
    }
    const rate = Number(body.ratePct);
    if (!Number.isFinite(rate) || rate <= 0 || rate > 100) return fail("ratePct must be > 0 and <= 100", 400);
    try {
      await prisma.winRate.upsert({ where: { currency }, create: { currency, ratePct: rate }, update: { ratePct: rate } });
    } catch {
      return fail("WinRate table is not set up yet — run the migration first", 503);
    }
    await prisma.auditLog.create({ data: { actorId: user.id, action: "win.rate", detail: `${currency}: ${rate}%` } });
    return ok({ currency, winRatePct: rate });
  } catch (err) {
    return toErrorResponse(err);
  }
}
