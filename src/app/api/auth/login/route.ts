import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession, setSessionCookie, SESSION_USER_SELECT } from "@/lib/auth";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { normalizeEmail, publicUser } from "@/lib/serialize";
import { rateLimit } from "@/lib/rate-limit";

/** Login — email or phone + password. TOTP accounts get totpRequired
 * (the /api/auth/login/totp step lands in the full rebuild). */
export async function POST(req: Request) {
  try {
    if (!rateLimit(`login:${req.headers.get("x-forwarded-for") ?? "unknown"}`, 10, 60_000)) {
      return fail("Too many attempts — try again in a minute", 429);
    }
    const body = await readJson<{ emailOrPhone?: string; password?: string }>(req);
    if (!body) return fail("Invalid JSON body");
    const emailOrPhone = (body.emailOrPhone ?? "").trim();
    const password = body.password ?? "";
    if (!emailOrPhone || !password) return fail("Email and password are required");
    const email = normalizeEmail(emailOrPhone);
    const user = email
      ? await prisma.user.findUnique({ where: { email }, select: SESSION_USER_SELECT })
      : await prisma.user.findFirst({ where: { phone: emailOrPhone }, select: SESSION_USER_SELECT });
    if (!user) return fail("No account matches those details", 401);
    if (!user.active) return fail("This account is deactivated", 403);
    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) return fail("No account matches those details", 401);
    if (user.totpEnabled && user.totpSecret) return ok({ totpRequired: true, userId: user.id });
    await setSessionCookie(await createSession(user.id, user.role as "owner" | "admin" | "user", user.sessionVersion));
    return ok({ user: publicUser(user) });
  } catch (err) {
    return toErrorResponse(err);
  }
}
