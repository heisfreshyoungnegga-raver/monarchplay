import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { dec, round2 } from "@/lib/money";
import { symbolFor } from "@/lib/country";
import { frozenCommission } from "@/lib/commission";
import { rateLimit } from "@/lib/rate-limit";

const METHODS = ["MTN", "Telecel", "AirtelTigo", "card"] as const;

/**
 * Deposit (demo cashier while the live MoMo gateway is off).
 * The gateway toggle is read live on every call: while Ghana's gateway
 * is "demo", this credits real cash and freezes the referring admin's
 * commission on the DepositEvent (legacy flat-% model). The moment the
 * owner switches the gateway live, this endpoint 403s — no credit, no
 * wallet change. No fee is invented: the total charged is the amount.
 * Min deposit comes from CurrencyConfig (default GH₵ 1) when the table
 * exists. Promotions / fixed-deposit / risk rules are NOT ported yet.
 */
export async function POST(req: Request) {
  try {
    const user = await requireAuth();
    if (!rateLimit(`deposit:${user.id}`, 10, 60_000)) return fail("Too many attempts — try again in a minute", 429);
    const me = await prisma.user.findUnique({ where: { id: user.id } });
    if (!me) return fail("Account not found", 404);
    if (me.blockedAt) return fail("This account is blocked and cannot deposit", 403);

    let gateway = "demo";
    try {
      const settings = await prisma.gatewaySettings.findUnique({ where: { id: "global" } });
      if (settings) gateway = settings.ghMomoGateway;
    } catch { gateway = "demo"; }
    if (gateway !== "demo") return fail("Demo deposits are off while the live gateway is active", 403, { code: "demo_deposits_disabled" });

    const body = await readJson<{ amount?: number; method?: string }>(req);
    if (!body) return fail("Invalid JSON body");
    const amount = Number(body.amount);
    const method = body.method ?? "";
    if (!Number.isFinite(amount) || amount <= 0) return fail("Amount must be > 0");
    if (!METHODS.includes(method as (typeof METHODS)[number])) return fail(`Method must be one of: ${METHODS.join(", ")}`);
    const fiatCurrency = me.currency ?? "GHS";
    const sym = symbolFor(fiatCurrency);
    let minDeposit = 1;
    try {
      const cfg = await prisma.currencyConfig.findUnique({ where: { currency: fiatCurrency } });
      if (cfg) minDeposit = dec(cfg.minDeposit);
    } catch { /* fall back to 1 */ }
    if (amount < minDeposit) return fail(`Minimum deposit via ${method} is ${sym} ${round2(minDeposit).toFixed(2)}`);

    const result = await prisma.$transaction(async (tx) => {
      const fresh = await tx.user.findUnique({ where: { id: user.id } });
      if (!fresh || !fresh.active) throw new Error("Account not found or inactive");
      let adminId: string | null = null;
      let pctInForce = 0;
      let commission = 0;
      if (fresh.referredByAdminId) {
        const admin = await tx.user.findUnique({ where: { id: fresh.referredByAdminId } });
        if (admin && admin.active && admin.role === "admin") {
          adminId = admin.id;
          const frozen = frozenCommission(admin.commissionPct ? dec(admin.commissionPct) : null, amount);
          pctInForce = frozen.pctInForce;
          commission = frozen.commission;
        }
      }
      const updated = await tx.user.update({ where: { id: user.id }, data: { cashBalance: round2(dec(fresh.cashBalance) + amount) } });
      const event = await tx.depositEvent.create({ data: { userId: user.id, adminId, amount: round2(amount), method, fiatCurrency, pctInForce: round2(pctInForce), commission: round2(commission) } });
      return { updated, event, commission };
    });
    return ok({ cash: dec(result.updated.cashBalance), coins: result.updated.coins, sim: dec(result.updated.simBalance), currency: result.event.fiatCurrency, deposit: { id: result.event.id, amount: dec(result.event.amount), method: result.event.method, fiatCurrency: result.event.fiatCurrency, pctInForce: dec(result.event.pctInForce), commission: result.commission, createdAt: result.event.createdAt.toISOString() } }, 201);
  } catch (err) {
    return toErrorResponse(err);
  }
}
