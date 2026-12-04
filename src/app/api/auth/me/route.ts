import { getSessionUser, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { normalizeEmail, publicUser } from "@/lib/serialize";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) return ok({ user: null });
    return ok({ user: publicUser(user) });
  } catch {
    return ok({ user: null });
  }
}

/**
 * PATCH /api/auth/me — change name and/or contact (one contact only:
 * an email, lowercased and unique, or a phone; switching type clears
 * the other field). Errors: empty name/contact 400; bad email/phone
 * 400; email taken 409.
 */
export async function PATCH(req: Request) {
  try {
    const user = await requireAuth();
    const body = await readJson<{ name?: string; emailOrPhone?: string }>(req);
    if (!body) return fail("Invalid JSON body");
    const data: { name?: string; email?: string | null; phone?: string | null } = {};
    if (body.name !== undefined) {
      const name = body.name.trim();
      if (!name) return fail("Name cannot be empty", 400);
      data.name = name;
    }
    if (body.emailOrPhone !== undefined) {
      const contact = body.emailOrPhone.trim();
      if (!contact) return fail("Contact cannot be empty", 400);
      if (contact.includes("@")) {
        const email = normalizeEmail(contact);
        if (!email) return fail("Enter a valid email address", 400);
        const taken = await prisma.user.findUnique({ where: { email }, select: { id: true } });
        if (taken && taken.id !== user.id) return fail("That email is already in use", 409);
        data.email = email;
        data.phone = null;
      } else {
        const phone = contact.replace(/[\s-]/g, "");
        if (!/^\+?\d{9,15}$/.test(phone)) return fail("Enter a valid phone number", 400);
        data.phone = phone;
        data.email = null;
      }
    }
    if (Object.keys(data).length === 0) return fail("Nothing to update", 400);
    const updated = await prisma.user.update({ where: { id: user.id }, data });
    return ok({ user: publicUser(updated) });
  } catch (err) {
    return toErrorResponse(err);
  }
}
