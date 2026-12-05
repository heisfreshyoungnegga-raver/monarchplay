import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { dec, round2, todayStr } from "@/lib/money";
import { payoutSummary } from "@/lib/payouts";
import { AuthError } from "@/lib/errors";
import type { AdminPayoutRequest } from "@prisma/client";

function serializeRequest(r: AdminPayoutRequest & { admin: { id: string; name: string; email: string | null } }) {
  return {
    id: r.id,
    admin: r.admin,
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
 * GET /api/owner/payout-requests?status=&currency= — every admin's
 * payout requests (newest first) + a per-admin commission overview
 * (earned / paid / requested / available) + totals. Owner only.
 * Approving a request moves NO money — the owner pays by hand (manual
 * MoMo, like deposits) and then marks the request paid.
 */
export async function GET(req: Request) {
  try {
    await requireRole("owner");
    const params = new URL(req.url).searchParams;
    const status = params.get("status") ?? undefined;
    const fiatCurrency = params.get("currency") ?? "GHS";
    if (status && !["pending", "approved", "rejected", "paid"].includes(status)) {
      return fail("status must be pending, approved, rejected or paid", 400);
    }
    const [requests, admins] = await Promise.all([
      prisma.adminPayoutRequest.findMany({
        where: { ...(status ? { status } : {}), fiatCurrency },
        orderBy: { createdAt: "desc" },
        take: 100,
        include: { admin: { select: { id: true, name: true, email: true } } },
      }),
      prisma.user.findMany({ where: { role: "admin" }, orderBy: { createdAt: "desc" }, select: { id: true, name: true, email: true, commissionPct: true, active: true } }),
    ]);
    const perAdmin = await Promise.all(
      admins.map(async (a) => {
        const summary = await payoutSummary(a.id, fiatCurrency);
        const pending = await prisma.adminPayoutRequest.aggregate({
          where: { adminId: a.id, fiatCurrency, status: "pending" },
          _sum: { amount: true },
          _count: { _all: true },
        });
        return {
          admin: { id: a.id, name: a.name, email: a.email, commissionPct: a.commissionPct === null ? null : dec(a.commissionPct), active: a.active },
          ...summary,
          pendingCount: pending._count._all,
          pendingAmount: round2(dec(pending._sum.amount)),
        };
      }),
    );
    const totals = {
      pending: { count: requests.filter((r) => r.status === "pending").length, amount: round2(requests.filter((r) => r.status === "pending").reduce((s, r) => s + dec(r.amount), 0)) },
      approved: { count: requests.filter((r) => r.status === "approved").length, amount: round2(requests.filter((r) => r.status === "approved").reduce((s, r) => s + dec(r.amount), 0)) },
      paid: { count: requests.filter((r) => r.status === "paid").length, amount: round2(requests.filter((r) => r.status === "paid").reduce((s, r) => s + dec(r.amount), 0)) },
    };
    return ok({ currency: fiatCurrency, requests: requests.map(serializeRequest), perAdmin, totals });
  } catch (err) {
    return toErrorResponse(err);
  }
}

/**
 * POST /api/owner/payout-requests — decide a request. Owner only.
 *   approve: pending → approved (no money moves).
 *   reject:  pending → rejected (reason required).
 *   paid:    approved → paid — the owner has paid by hand; writes the
 *            CommissionPayout row so the settlement ledger stays
 *            consistent, and records the MoMo reference.
 */
export async function POST(req: Request) {
  try {
    const user = await requireRole("owner");
    const body = await readJson<{ id?: string; action?: string; reason?: string; reference?: string }>(req);
    if (!body?.id || !body?.action) return fail("id and action are required", 400);
    if (!["approve", "reject", "paid"].includes(body.action)) return fail('action must be "approve", "reject" or "paid"', 400);
    const row = await prisma.adminPayoutRequest.findUnique({ where: { id: body.id } });
    if (!row) return fail("Payout request not found", 404);
    const now = new Date();
    if (body.action === "approve") {
      if (row.status !== "pending") throw new AuthError(409, `Request is already ${row.status}`);
      const updated = await prisma.$transaction([
        prisma.adminPayoutRequest.update({ where: { id: row.id }, data: { status: "approved", decidedBy: user.id, decidedAt: now } }),
        prisma.auditLog.create({ data: { actorId: user.id, action: "commission.payout-approve", targetId: row.id, detail: `GH₵ ${dec(row.amount).toFixed(2)} approved for ${row.adminId}` } }),
      ]);
      return ok({ ok: true, status: "approved", request: { id: updated[0].id, status: updated[0].status } });
    }
    if (body.action === "reject") {
      if (row.status !== "pending") throw new AuthError(409, `Request is already ${row.status}`);
      const reason = (body.reason ?? "").trim();
      if (!reason) return fail("A reason is required to reject", 400);
      const updated = await prisma.$transaction([
        prisma.adminPayoutRequest.update({ where: { id: row.id }, data: { status: "rejected", reason: reason.slice(0, 200), decidedBy: user.id, decidedAt: now } }),
        prisma.auditLog.create({ data: { actorId: user.id, action: "commission.payout-reject", targetId: row.id, detail: reason.slice(0, 200) } }),
      ]);
      return ok({ ok: true, status: "rejected", request: { id: updated[0].id, status: updated[0].status } });
    }
    // paid: only from approved; records the CommissionPayout row so the
    // owner's settlement view (owed − paid) counts this payment.
    if (row.status !== "approved") throw new AuthError(409, `Only an approved request can be marked paid (now ${row.status})`);
    const reference = (body.reference ?? "").trim() || null;
    const day = todayStr();
    const updated = await prisma.$transaction(async (tx) => {
      const req2 = await tx.adminPayoutRequest.update({
        where: { id: row.id },
        data: { status: "paid", paidBy: user.id, paidAt: now, reference },
      });
      const payout = await tx.commissionPayout.create({
        data: {
          adminId: row.adminId,
          amount: row.amount,
          method: row.method,
          fiatCurrency: row.fiatCurrency,
          reference,
          periodFrom: day,
          periodTo: day,
          createdBy: user.id,
        },
      });
      await tx.auditLog.create({
        data: { actorId: user.id, action: "commission.payout", targetId: row.id, detail: `GH₵ ${dec(row.amount).toFixed(2)} paid to ${row.adminId} via ${row.method}${reference ? ` (ref ${reference})` : ""}` },
      });
      return { req2, payout };
    });
    return ok({ ok: true, status: "paid", request: { id: updated.req2.id, status: updated.req2.status }, payoutId: updated.payout.id });
  } catch (err) {
    return toErrorResponse(err);
  }
}
