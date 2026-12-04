import { NextResponse } from "next/server";
import { cached, dayRange, fetchMatches } from "../_lib";

export const dynamic = "force-dynamic";

// GET /api/public/football/matches/results — finished matches, last 7 days.
// ?limit=n (default 20, max 100). This is the source the bet settler reads.
export async function GET(req: Request) {
  try {
    const limit = Math.min(100, Math.max(1, parseInt(new URL(req.url).searchParams.get("limit") ?? "", 10) || 20));
    const items = await cached("results", 600000, async () => {
      const raw = await fetchMatches({
        dates: dayRange(-7, -1),
        states: new Set(["post"]),
        market: "1x2",
      });
      raw.sort((a, b) => new Date(b.match.kickoffAt).getTime() - new Date(a.match.kickoffAt).getTime());
      return raw;
    });
    return NextResponse.json(
      { success: true, data: items.slice(0, limit), timestamp: new Date().toISOString() },
      { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=60" } },
    );
  } catch (e) {
    return NextResponse.json({ success: false, error: String((e as Error)?.message ?? e) }, { status: 500 });
  }
}
