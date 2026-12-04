import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { round2 } from "@/lib/money";

/**
 * POST /api/owner/fixed-deposit — set (or clear) ONE fixed deposit
 * amount per fiat. When set, every deposit in that fiat must be
 * exactly that amount. amount null/omitted = clear = OFF.
 * Audit-logged (deposit.fixed_amount). 503 when the table is missing.
 */
export async function POST(req: Request) {
  try {
    const user = await requireRole("owner");
    const body = await readJson<{ currency?: string; amount?: number | null }>(req);
    if (!body) return fail("Invalid JSON body");
    const currency = (body.currency ?? "GHS").toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency)) return fail("Bad currency code", 400);
    if (body.amount === null || body.amount === undefined) {
      try {
        await prisma.fixedDeposit.delete({ where: { currency } });
      } catch { /* no row = already OFF */ }
      await prisma.auditLog.create({ data: { actorId: user.id, action: "deposit.fixed_amount", detail: `${currency}: cleared (OFF)` } });
      return ok({ currency, fixedDepositAmount: null });
    }
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount <= 0 || round2(amount) !== amount) return fail("Amount must be > 0 with at most 2 decimals", 400);
    try {
      await prisma.fixedDeposit.upsert({ where: { currency }, create: { currency, amount: round2(amount) }, update: { amount: round2(amount) } });
    } catch {
      return fail("FixedDeposit table is not set up yet — run the migration first", 503);
    }
    await prisma.auditLog.create({ data: { actorId: user.id, action: "deposit.fixed_amount", detail: `${currency}: fixed at ${round2(amount).toFixed(2)}` } });
    return ok({ currency, fixedDepositAmount: round2(amount) });
  } catch (err) {
    return toErrorResponse(err);
  }
}
