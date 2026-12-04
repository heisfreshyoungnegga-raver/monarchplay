import bcrypt from "bcryptjs";
import { requireAuth, killSessions, createSession, setSessionCookie } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { AuthError } from "@/lib/errors";

/** POST /api/auth/change-password — current password verified first;
 * new password >= 6 chars and different. Other sessions are killed. */
export async function POST(req: Request) {
  try {
    const user = await requireAuth();
    const body = await readJson<{ currentPassword?: string; newPassword?: string }>(req);
    if (!body) return fail("Invalid JSON body");
    const current = body.currentPassword ?? "";
    const next = body.newPassword ?? "";
    if (next.length < 6) return fail("New password must be at least 6 characters", 400);
    if (next === current) return fail("New password must be different from the current one", 400);
    const me = await prisma.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
    if (!me) return fail("Account not found", 404);
    if (!(await bcrypt.compare(current, me.passwordHash))) throw new AuthError(403, "Current password is wrong");
    const passwordHash = await bcrypt.hash(next, 10);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });
    const sv = await killSessions(user.id);
    await setSessionCookie(await createSession(user.id, user.role as "owner" | "admin" | "user", sv));
    return ok({ ok: true });
  } catch (err) {
    return toErrorResponse(err);
  }
}
