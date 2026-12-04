import { Prisma } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { dec, round2 } from "@/lib/money";

/**
 * GET /api/owner/currency-config — per-fiat platform rules (min
 * deposit/stake, conversion rate, decay step, withdrawal thresholds)
 * + fixed-deposit amounts + win rates + win exceptions per currency.
 * POST — upsert one currency's row (owner only).
 */
export async function GET() {
  try {
    await requireRole("owner");
    const [configs, fixed, rates, exceptions] = await Promise.all([
      prisma.currencyConfig.findMany(),
      prisma.fixedDeposit.findMany().catch(() => []),
      prisma.winRate.findMany().catch(() => []),
      prisma.winException.findMany().catch(() => []),
    ]);
    const fixedMap = new Map(fixed.map((f) => [f.currency, dec(f.amount)]));
    const rateMap = new Map(rates.map((r) => [r.currency, dec(r.ratePct)]));
    const excMap = new Map(exceptions.map((e) => [e.currency, dec(e.chancePct)]));
    return ok({
      currencies: configs.map((c) => ({
        currency: c.currency, symbol: c.symbol,
        minDeposit: dec(c.minDeposit), minStake: dec(c.minStake),
        conversionRate: dec(c.conversionRate), decayStep: dec(c.decayStep),
        withdrawalOwnerThreshold: dec(c.withdrawalOwnerThreshold),
        withdrawalMax: c.withdrawalMax != null ? dec(c.withdrawalMax) : null,
        enabled: c.enabled,
        fixedDepositAmount: fixedMap.get(c.currency) ?? null,
        winRatePct: rateMap.get(c.currency) ?? null,
        winExceptionPct: excMap.get(c.currency) ?? null,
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
      currency?: string; symbol?: string; minDeposit?: number; minStake?: number;
      conversionRate?: number; decayStep?: number; withdrawalOwnerThreshold?: number;
      withdrawalMax?: number | null; enabled?: boolean;
    }>(req);
    if (!body) return fail("Invalid JSON body");
    const currency = (body.currency ?? "").toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency)) return fail("Bad currency code", 400);
    const data: Record<string, unknown> = {};
    if (body.symbol !== undefined) data.symbol = body.symbol;
    for (const key of ["minDeposit", "minStake", "conversionRate", "decayStep", "withdrawalOwnerThreshold"] as const) {
      if (body[key] !== undefined) {
        const v = Number(body[key]);
        if (!Number.isFinite(v) || v < 0) return fail(`${key} must be >= 0`, 400);
        data[key] = round2(v);
      }
    }
    if (body.withdrawalMax !== undefined) {
      data.withdrawalMax = body.withdrawalMax === null ? null : round2(Number(body.withdrawalMax));
    }
    if (body.enabled !== undefined) data.enabled = !!body.enabled;
    const row = await prisma.currencyConfig.upsert({
      where: { currency },
      create: { currency, symbol: (body.symbol ?? "GH₵"), minDeposit: 1, minStake: 1, conversionRate: 5, ...data } as Prisma.CurrencyConfigCreateInput,
      update: data as Prisma.CurrencyConfigUpdateInput,
    });
    await prisma.auditLog.create({ data: { actorId: user.id, action: "platform.settings", detail: `currency ${currency} updated` } });
    return ok({ currency: row.currency, symbol: row.symbol, minDeposit: dec(row.minDeposit), minStake: dec(row.minStake), conversionRate: dec(row.conversionRate) });
  } catch (err) {
    return toErrorResponse(err);
  }
}
