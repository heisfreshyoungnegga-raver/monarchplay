import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { AuthError } from "@/lib/errors";

/**
 * GET /api/admin/kyc — my downline's KYC queue. POST — approve or
 * reject a submission (reason required for rejection). KYC is
 * informational ONLY — it never blocks deposits or play.
 */
export async function GET() {
  try {
    const user = await requireRole("admin", "owner");
    const where = user.role === "admin" ? { user: { referredByAdminId: user.id } } : {};
    const rows = await prisma.kycSubmission.findMany({
      where, orderBy: { createdAt: "desc" }, take: 100,
      include: { user: { select: { id: true, name: true, email: true } } },
    });
    return ok({
      submissions: rows.map((k) => ({
        id: k.id, documentType: k.documentType, documentUrl: k.documentUrl, status: k.status,
        autoApproved: k.autoApproved, rejectionReason: k.rejectionReason,
        user: k.user, createdAt: k.createdAt.toISOString(),
        reviewedAt: k.reviewedAt?.toISOString() ?? null,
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
    const sub = await prisma.kycSubmission.findUnique({ where: { id: body.id }, include: { user: { select: { referredByAdminId: true } } } });
    if (!sub) return fail("Submission not found", 404);
    if (user.role === "admin" && sub.user.referredByAdminId !== user.id) throw new AuthError(403, "That submission is not in your downline");
    if (sub.status !== "pending") return fail(`Submission is already ${sub.status}`, 409);
    if (body.action === "reject" && !(body.reason ?? "").trim()) return fail("A reason is required to reject", 400);
    await prisma.$transaction([
      prisma.kycSubmission.update({
        where: { id: sub.id },
        data: {
          status: body.action === "approve" ? "approved" : "rejected",
          reviewedBy: user.id, reviewedAt: new Date(),
          rejectionReason: body.action === "reject" ? (body.reason ?? "").trim().slice(0, 200) : null,
        },
      }),
      prisma.auditLog.create({ data: { actorId: user.id, action: body.action === "approve" ? "kyc.approve" : "kyc.reject", targetId: sub.id } }),
    ]);
    return ok({ ok: true, status: body.action === "approve" ? "approved" : "rejected" });
  } catch (err) {
    return toErrorResponse(err);
  }
}
