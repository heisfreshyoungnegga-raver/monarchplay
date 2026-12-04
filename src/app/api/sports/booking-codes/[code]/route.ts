import { fail, ok, toErrorResponse } from "@/lib/http";
import { loadBookingCode } from "@/lib/sports";

/** GET /api/sports/booking-codes/[code] — load a booking code back into
 * a slip. Public (anyone with the code can load it); placing from it
 * still requires a signed-in account with the cash to cover the stake. */
export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await ctx.params;
    const slip = await loadBookingCode(code);
    if (!slip) return fail("Booking code not found", 404);
    return ok({ slip });
  } catch (err) {
    return toErrorResponse(err);
  }
}
