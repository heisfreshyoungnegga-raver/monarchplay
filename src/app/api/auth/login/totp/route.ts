import { verifySync } from "otplib";
import { prisma } from "@/lib/prisma";
import { createSession, setSessionCookie, SESSION_USER_SELECT } from "@/lib/auth";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { publicUser } from "@/lib/serialize";
import { rateLimit } from "@/lib/rate-limit";

/** POST /api/auth/login/totp — second step for TOTP accounts: the
 * userId from the login response + the 6-digit code. Issues the
 * session only when the code verifies. */
export async function POST(req: Request) {
  try {
    if (!rateLimit(`totp:${req.headers.get("x-forwarded-for") ?? "unknown"}`, 10, 60_000)) {
      return fail("Too many attempts — try again in a minute", 429);
    }
    const body = await readJson<{ userId?: string; code?: string }>(req);
    if (!body) return fail("Invalid JSON body");
    const { userId, code } = body;
    if (!userId || !code) return fail("userId and code are required", 400);
    const user = await prisma.user.findUnique({ where: { id: userId }, select: SESSION_USER_SELECT });
    if (!user || !user.active) return fail("No account matches those details", 401);
    if (!user.totpEnabled || !user.totpSecret) return fail("Two-factor is not enabled on this account", 400);
    if (!verifySync({ secret: user.totpSecret, token: code.replace(/\s/g, "") }).valid) return fail("That code is not correct", 401);
    await setSessionCookie(await createSession(user.id, user.role as "owner" | "admin" | "user", user.sessionVersion));
    return ok({ user: publicUser(user) });
  } catch (err) {
    return toErrorResponse(err);
  }
}
