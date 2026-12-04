import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { dec } from "@/lib/money";
import { AuthError } from "@/lib/errors";

const OWNER_THRESHOLD = 500; // GH₵ — above this, the owner must approve second

/**
 * GET /api/admin/withdrawals — my downline's withdrawal queue.
 * POST — decide: approve / reject. Small amounts end at approved;
 * large amounts (>= threshold) go to admin_approved and wait for the
 * owner. Approval moves NO money — the owner pays out. Rejection needs
 * a reason. Every decision writes an AuditLog row.
 */
export async function GET() {
  try {
    const user = await requireRole("admin", "owner");
    const where = user.role === "admin" ? { adminId: user.id } : {};
    const rows = await prisma.withdrawal.findMany({
      where, orderBy: { createdAt: "desc" }, take: 100,
      include: { user: { select: { id: true, name: true, email: true, phone: true } } },
    });
    return ok({
      withdrawals: rows.map((w) => ({
        id: w.id, amount: dec(w.amount), method: w.method, status: w.status,
        fiatCurrency: w.fiatCurrency, reason: w.reason,
        account: { type: w.accountType, name: w.accountName, detail: w.accountDetail },
        user: w.user, createdAt: w.createdAt.toISOString(), decidedAt: w.decidedAt?.toISOString() ?? null,
      })),
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireRole("admin", "owner");
    const body = await readJson<{ id?: string; action?: string; reason?: string }>(req);
    if (!body?.id || !body?.action) return fail("id and action are required", 400);
    if (!["approve", "reject"].includes(body.action)) return fail('action must be "approve" or "reject"', 400);
    const w = await prisma.withdrawal.findUnique({ where: { id: body.id } });
    if (!w) return fail("Withdrawal not found", 404);
    if (user.role === "admin" && w.adminId !== user.id) throw new AuthError(403, "That withdrawal is not in your downline");
    if (w.status !== "pending" && w.status !== "admin_approved") return fail(`Withdrawal is already ${w.status}`, 409);
    if (body.action === "reject") {
      const reason = (body.reason ?? "").trim();
      if (!reason) return fail("A reason is required to reject", 400);
      await prisma.$transaction([
        prisma.withdrawal.update({ where: { id: w.id }, data: { status: "rejected", decidedBy: user.id, reason, decidedAt: new Date() } }),
        prisma.auditLog.create({ data: { actorId: user.id, action: "withdrawal.reject", targetId: w.id, detail: reason.slice(0, 200) } }),
      ]);
      return ok({ ok: true, status: "rejected" });
    }
    // Approve: small amounts finish here; large ones need the owner.
    const large = dec(w.amount) >= OWNER_THRESHOLD;
    const next = large ? "admin_approved" : "approved";
    await prisma.$transaction([
      prisma.withdrawal.update({
        where: { id: w.id },
        data: next === "approved"
          ? { status: "approved", adminApprovedAt: new Date(), decidedBy: user.id, decidedAt: new Date() }
          : { status: "admin_approved", adminApprovedAt: new Date(), decidedBy: user.id },
      }),
      prisma.auditLog.create({ data: { actorId: user.id, action: "withdrawal.approve", targetId: w.id, detail: large ? "admin approval — awaiting owner" : "approved" } }),
    ]);
    return ok({ ok: true, status: next, needsOwner: large });
  } catch (err) {
    return toErrorResponse(err);
  }
}
