import { generateSecret, generateURI } from "otplib";
import QRCode from "qrcode";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ok, toErrorResponse } from "@/lib/http";

/**
 * POST /api/auth/2fa/setup — start TOTP enrolment: generate a secret,
 * store it (NOT enabled yet), return the otpauth URL + QR code image.
 * The secret is never returned by any endpoint after setup.
 */
export async function POST() {
  try {
    const user = await requireAuth();
    const secret = generateSecret();
    const otpauth = generateURI({ issuer: "MonarchPlay", label: user.email ?? user.id, secret });
    const qr = await QRCode.toDataURL(otpauth);
    await prisma.user.update({ where: { id: user.id }, data: { totpSecret: secret } });
    return ok({ otpauth, qr });
  } catch (err) {
    return toErrorResponse(err);
  }
}
