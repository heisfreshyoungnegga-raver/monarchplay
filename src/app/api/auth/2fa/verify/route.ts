import { verifySync } from "otplib";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";

/** POST /api/auth/2fa/verify — confirm the setup code; only then does
 * TOTP flip on. Writes an audit entry. */
export async function POST(req: Request) {
  try {
    const user = await requireAuth();
    const body = await readJson<{ code?: string }>(req);
    if (!body?.code) return fail("Code is required", 400);
    const me = await prisma.user.findUnique({ where: { id: user.id }, select: { totpSecret: true } });
    if (!me?.totpSecret) return fail("Set up two-factor first", 400);
    if (!verifySync({ secret: me.totpSecret, token: body.code.replace(/\s/g, "") }).valid) return fail("That code is not correct", 401);
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { totpEnabled: true } }),
      prisma.auditLog.create({ data: { actorId: user.id, action: "auth.2fa.enable", targetId: user.id } }),
    ]);
    return ok({ ok: true, enabled: true });
  } catch (err) {
    return toErrorResponse(err);
  }
}
