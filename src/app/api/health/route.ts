import { ok } from "@/lib/http";

export async function GET() {
  return ok({ ok: true, service: "monarchplay", time: new Date().toISOString() });
}
