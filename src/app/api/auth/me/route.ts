import { getSessionUser } from "@/lib/auth";
import { ok } from "@/lib/http";
import { publicUser } from "@/lib/serialize";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) return ok({ user: null });
    return ok({ user: publicUser(user) });
  } catch {
    return ok({ user: null });
  }
}
