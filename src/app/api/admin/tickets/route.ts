import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { AuthError } from "@/lib/errors";

/**
 * GET /api/admin/tickets — my downline's tickets, newest first.
 * POST — reply to a ticket (status open/answered -> answered) or close
 * it. The player opens tickets from the account page; the admin side
 * answers here. Every reply writes an AuditLog row.
 */
export async function GET() {
  try {
    const user = await requireRole("admin", "owner");
    const where = user.role === "admin" ? { adminId: user.id } : {};
    const rows = await prisma.ticket.findMany({
      where, orderBy: { updatedAt: "desc" }, take: 100,
      include: {
        user: { select: { id: true, name: true, email: true } },
        messages: { orderBy: { createdAt: "asc" }, select: { id: true, senderId: true, senderRole: true, body: true, createdAt: true } },
      },
    });
    return ok({
      tickets: rows.map((t) => ({
        id: t.id, subject: t.subject, status: t.status, user: t.user,
        createdAt: t.createdAt.toISOString(), updatedAt: t.updatedAt.toISOString(),
        messages: t.messages.map((m) => ({ ...m, createdAt: m.createdAt.toISOString() })),
      })),
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireRole("admin", "owner");
    const body = await readJson<{ id?: string; action?: string; body?: string }>(req);
    if (!body?.id || !body?.action) return fail("id and action are required", 400);
    const ticket = await prisma.ticket.findUnique({ where: { id: body.id }, include: { messages: { take: 1 } } });
    if (!ticket) return fail("Ticket not found", 404);
    if (user.role === "admin" && ticket.adminId !== user.id) throw new AuthError(403, "That ticket is not in your downline");
    if (ticket.status === "closed") return fail("Ticket is already closed", 409);
    if (body.action === "close") {
      await prisma.$transaction([
        prisma.ticket.update({ where: { id: ticket.id }, data: { status: "closed" } }),
        prisma.auditLog.create({ data: { actorId: user.id, action: "ticket.close", targetId: ticket.id } }),
      ]);
      return ok({ ok: true, status: "closed" });
    }
    if (body.action === "reply") {
      const text = (body.body ?? "").trim();
      if (!text) return fail("Reply cannot be empty", 400);
      await prisma.$transaction([
        prisma.ticketMessage.create({ data: { ticketId: ticket.id, senderId: user.id, senderRole: "admin", body: text } }),
        prisma.ticket.update({ where: { id: ticket.id }, data: { status: "answered" } }),
        prisma.auditLog.create({ data: { actorId: user.id, action: "ticket.reply", targetId: ticket.id } }),
      ]);
      return ok({ ok: true, status: "answered" });
    }
    return fail('action must be "reply" or "close"', 400);
  } catch (err) {
    return toErrorResponse(err);
  }
}
