import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";

/**
 * POST /api/owner/reveal — return ONE unmasked value and write an
 * audit entry (the audit names the kind, never the value). Kinds are
 * whitelisted; gateway secrets are never revealable.
 * Owner kinds: withdrawal-account | user-contact | payout-account.
 * Admin kinds (admin only, own downline): admin-withdrawal-account |
 * admin-user-contact.
 */
const OWNER_KINDS = ["withdrawal-account", "user-contact", "payout-account"] as const;
const ADMIN_KINDS = ["admin-withdrawal-account", "admin-user-contact"] as const;

export async function POST(req: Request) {
  try {
    const user = await requireRole("owner", "admin");
    const body = await readJson<{ kind?: string; id?: string }>(req);
    if (!body?.kind || !body?.id) return fail("kind and id are required", 400);
    const kind = body.kind;
    const id = body.id;
    const isOwnerKind = (OWNER_KINDS as readonly string[]).includes(kind);
    const isAdminKind = (ADMIN_KINDS as readonly string[]).includes(kind);
    if (!isOwnerKind && !isAdminKind) return fail("Unknown kind", 400);
    if (isOwnerKind && user.role !== "owner") return fail("Forbidden for this role", 403);
    if (isAdminKind && user.role !== "admin") return fail("Forbidden for this role", 403);

    let value: unknown = null;
    if (kind === "withdrawal-account" || kind === "admin-withdrawal-account") {
      const w = await prisma.withdrawal.findUnique({ where: { id } });
      if (!w) return fail("Withdrawal not found", 404);
      if (kind === "admin-withdrawal-account" && w.adminId !== user.id) return fail("That withdrawal is not in your downline", 404);
      value = { accountType: w.accountType, accountName: w.accountName, accountDetail: w.accountDetail };
    } else if (kind === "user-contact" || kind === "admin-user-contact") {
      const u = await prisma.user.findUnique({ where: { id }, select: { id: true, name: true, email: true, phone: true, referredByAdminId: true } });
      if (!u) return fail("User not found", 404);
      if (kind === "admin-user-contact" && u.referredByAdminId !== user.id) return fail("That player is not in your downline", 404);
      value = { name: u.name, email: u.email, phone: u.phone };
    } else if (kind === "payout-account") {
      const admin = await prisma.user.findUnique({ where: { id }, select: { id: true, name: true, email: true, phone: true, role: true } });
      if (!admin || admin.role !== "admin") return fail("Admin not found", 404);
      const account = await prisma.withdrawalAccount.findUnique({ where: { userId: id } });
      value = {
        adminName: admin.name, email: admin.email, phone: admin.phone,
        account: account
          ? { type: account.type, bankName: account.bankName, accountNumber: account.accountNumber, network: account.network, phoneNumber: account.phoneNumber, accountName: account.accountName }
          : null,
      };
    }
    await prisma.auditLog.create({ data: { actorId: user.id, action: "data.reveal", targetId: id, detail: `revealed ${kind}` } });
    return ok({ ok: true, kind, id, value });
  } catch (err) {
    return toErrorResponse(err);
  }
}
