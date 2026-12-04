import bcrypt from "bcryptjs";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";

/** POST /api/auth/2fa/disable — password-verified. Clears the secret
 * and flips TOTP off. Writes an audit entry. */
export async function POST(req: Request) {
  try {
    const user = await requireAuth();
    const body = await readJson<{ password?: string }>(req);
    if (!body?.password) return fail("Password is required", 400);
    const me = await prisma.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
    if (!me || !(await bcrypt.compare(body.password, me.passwordHash))) return fail("Password is wrong", 401);
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { totpEnabled: false, totpSecret: null } }),
      prisma.auditLog.create({ data: { actorId: user.id, action: "auth.2fa.disable", targetId: user.id } }),
    ]);
    return ok({ ok: true, enabled: false });
  } catch (err) {
    return toErrorResponse(err);
  }
}
