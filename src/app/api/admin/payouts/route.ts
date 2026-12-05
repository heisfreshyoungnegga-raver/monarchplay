import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { dec, round2 } from "@/lib/money";
import { rateLimit } from "@/lib/rate-limit";
import { isMomoMethod, isPayoutMethod, payoutSummary } from "@/lib/payouts";
import type { AdminPayoutRequest } from "@prisma/client";

function serializeRequest(r: AdminPayoutRequest) {
  return {
    id: r.id,
    amount: dec(r.amount),
    method: r.method,
    network: r.network,
    phoneNumber: r.phoneNumber,
    accountName: r.accountName,
    accountNumber: r.accountNumber,
    status: r.status,
    reason: r.reason,
    reference: r.reference,
    createdAt: r.createdAt.toISOString(),
    decidedAt: r.decidedAt?.toISOString() ?? null,
    paidAt: r.paidAt?.toISOString() ?? null,
  };
}

/**
 * GET /api/admin/payouts — the requesting admin's OWN commission
 * picture only: summary (earned / paid / requested / available),
 * their payout requests, and their last-used payout details for
 * pre-fill. An admin can never see another admin's numbers here —
 * every query is scoped to the session user. The owner calling this
 * endpoint sees their own (empty) picture only; owner oversight lives
 * under /api/owner/payout-requests.
 */
export async function GET() {
  try {
    const user = await requireRole("admin", "owner");
    const fiatCurrency = user.currency ?? "GHS";
    const [summary, requests] = await Promise.all([
      payoutSummary(user.id, fiatCurrency),
      prisma.adminPayoutRequest.findMany({
        where: { adminId: user.id },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
    ]);
    const last = requests[0] ?? null;
    return ok({
      currency: fiatCurrency,
      commissionPct: user.commissionPct === null ? null : dec(user.commissionPct),
      summary,
      requests: requests.map(serializeRequest),
      lastDetails: last
        ? {
            method: last.method,
            network: last.network,
            phoneNumber: last.phoneNumber,
            accountName: last.accountName,
            accountNumber: last.accountNumber,
          }
        : null,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

/**
 * POST /api/admin/payouts — request a payout of available commission.
 * Request only: no money moves here. The amount must be > 0 and ≤ the
 * available balance, recomputed inside the transaction so two racing
 * requests cannot overdraw the same balance.
 */
export async function POST(req: Request) {
  try {
    const user = await requireRole("admin", "owner");
    if (!rateLimit(`payout-request:${user.id}`, 5, 60_000)) return fail("Too many attempts — try again in a minute", 429);
    const body = await readJson<{
      amount?: number;
      method?: string;
      network?: string;
      phoneNumber?: string;
      accountName?: string;
      accountNumber?: string;
    }>(req);
    if (!body) return fail("Invalid JSON body");
    const amount = round2(Number(body.amount));
    if (!Number.isFinite(amount) || amount <= 0) return fail("Amount must be > 0", 400);
    const method = (body.method ?? "").trim();
    if (!isPayoutMethod(method)) return fail("Method must be MTN, Telecel, AirtelTigo, bank or cash", 400);
    const network = (body.network ?? "").trim() || null;
    const phoneNumber = (body.phoneNumber ?? "").replace(/\s+/g, "");
    const accountName = (body.accountName ?? "").trim() || null;
    const accountNumber = (body.accountNumber ?? "").replace(/\s+/g, "");
    if (isMomoMethod(method)) {
      if (!phoneNumber) return fail("A MoMo number is required", 400);
      if (!accountName) return fail("The account holder name is required", 400);
    }
    if (method === "bank") {
      if (!accountNumber) return fail("A bank account number is required", 400);
      if (!accountName) return fail("The account holder name is required", 400);
    }
    const fiatCurrency = user.currency ?? "GHS";
    // Recompute the available balance inside the transaction, then
    // create the request in the same transaction.
    const result: { ok: true; row: AdminPayoutRequest } | { ok: false; error: string } = await prisma.$transaction(async (tx) => {
      const [earned, paid, requested] = await Promise.all([
        tx.depositEvent.aggregate({ where: { adminId: user.id, fiatCurrency }, _sum: { commission: true } }),
        tx.commissionPayout.aggregate({ where: { adminId: user.id, fiatCurrency }, _sum: { amount: true } }),
        tx.adminPayoutRequest.aggregate({ where: { adminId: user.id, fiatCurrency, status: { in: ["pending", "approved"] } }, _sum: { amount: true } }),
      ]);
      const available = round2(dec(earned._sum.commission) - dec(paid._sum.amount) - dec(requested._sum.amount));
      if (amount > available) return { ok: false as const, error: `Amount exceeds your available commission (GH₵ ${available.toFixed(2)})` };
      const row = await tx.adminPayoutRequest.create({
        data: {
          adminId: user.id,
          amount,
          fiatCurrency,
          method,
          network: isMomoMethod(method) ? method : network,
          phoneNumber: phoneNumber || null,
          accountName,
          accountNumber: accountNumber || null,
          status: "pending",
        },
      });
      await tx.auditLog.create({
        data: { actorId: user.id, action: "commission.payout-request", targetId: row.id, detail: `GH₵ ${amount.toFixed(2)} via ${method}` },
      });
      return { ok: true as const, row };
    });
    if (!result.ok) return fail(result.error, 400);
    const summary = await payoutSummary(user.id, fiatCurrency);
    return ok({ request: serializeRequest(result.row), summary }, 201);
  } catch (err) {
    return toErrorResponse(err);
  }
}
