import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createSession, setSessionCookie, SESSION_USER_SELECT } from "@/lib/auth";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { normalizeCode, normalizeEmail, publicUser } from "@/lib/serialize";
import { currencyForCountry, isOfferedCountry } from "@/lib/country";
import { rateLimit } from "@/lib/rate-limit";

/**
 * Register — email only (no phone-only signup). New account starts at
 * GH₵ 0.00 cash, 1000 SIM, 5 coins; a valid referral code adds exactly
 * 5 more (10 total), one redemption per user ever. Country (GH | NG) is
 * picked at register and the fiat derived from it is IMMUTABLE after.
 * First-account rule: if no user with role 'owner' exists yet, the new
 * account is created as owner (admin + super admin — owner is the top
 * role and opens /admin and /owner); every later signup is role 'user'.
 */
export async function POST(req: Request) {
  try {
    if (!rateLimit(`register:${req.headers.get("x-forwarded-for") ?? "unknown"}`, 10, 60_000)) {
      return fail("Too many attempts — try again in a minute", 429);
    }
    const body = await readJson<{ name?: string; emailOrPhone?: string; password?: string; refCode?: string; country?: string }>(req);
    if (!body) return fail("Invalid JSON body");
    const name = (body.name ?? "").trim();
    const emailOrPhone = (body.emailOrPhone ?? "").trim();
    const password = body.password ?? "";
    const refCode = body.refCode ? normalizeCode(body.refCode) : null;
    const country = (body.country ?? "GH").toUpperCase();
    if (!isOfferedCountry(country)) return fail("Country must be Ghana or Nigeria", 400);
    const currency = currencyForCountry(country);
    if (!name) return fail("Name is required");
    if (!emailOrPhone) return fail("Email or phone is required");
    if (password.length < 6) return fail("Password must be at least 6 characters");
    const email = normalizeEmail(emailOrPhone);
    if (!email) return fail("Enter a valid email address");

    const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) return fail("An account with this email already exists", 409);

    let codeRow: { id: string; adminId: string; active: boolean } | null = null;
    if (refCode) {
      codeRow = await prisma.referralCode.findUnique({ where: { code: refCode }, select: { id: true, adminId: true, active: true } });
      if (!codeRow || !codeRow.active) return fail("Invalid referral code", 400);
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await prisma.$transaction(async (tx) => {
      // First-account rule: serialise concurrent first signups with an
      // advisory lock so two accounts can never both see "no owner yet".
      await tx.$executeRaw(Prisma.sql`SELECT pg_advisory_xact_lock(20261205)`);
      const ownerExists = await tx.user.findFirst({ where: { role: "owner" }, select: { id: true } });
      const user = await tx.user.create({
        data: {
          name, email, phone: null, passwordHash, role: ownerExists ? "user" : "owner", country, currency,
          cashBalance: 0, simBalance: 1000, coins: codeRow ? 10 : 5,
          referredByAdminId: codeRow?.adminId ?? null, referralCodeUsed: refCode,
        },
        select: SESSION_USER_SELECT,
      });
      if (codeRow) await tx.redemption.create({ data: { userId: user.id, codeId: codeRow.id, coins: 5 } });
      return user;
    });
    // free_coins(signup) promotions — best-effort, never blocks signup.
    try {
      const now = new Date();
      const promos = await prisma.promotion.findMany({
        where: {
          active: true, type: "free_coins", trigger: "signup", startAt: { lte: now },
          AND: [
            { OR: [{ endAt: null }, { endAt: { gte: now } }] },
            codeRow ? { OR: [{ targetAdminId: null }, { targetAdminId: codeRow.adminId }] } : { targetAdminId: null },
          ],
        },
      });
      for (const p of promos) {
        if (!p.coinAmount) continue;
        await prisma.$transaction(async (tx) => {
          await tx.promotionGrant.create({ data: { promotionId: p.id, userId: created.id, amount: p.coinAmount!, wallet: "coins" } });
          await tx.user.update({ where: { id: created.id }, data: { coins: { increment: p.coinAmount! } } });
        });
      }
    } catch { /* promotions are best-effort */ }
    await setSessionCookie(await createSession(created.id, created.role));
    return ok({ user: publicUser(created), referredBonusCoins: codeRow ? 5 : 0 }, 201);
  } catch (err) {
    return toErrorResponse(err);
  }
}
