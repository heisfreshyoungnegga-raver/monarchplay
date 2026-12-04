import { NextResponse } from "next/server";
import { cached, dayRange, fetchMatches } from "../_lib";

export const dynamic = "force-dynamic";

// GET /api/public/football/matches/today — every football match today from
// ESPN (47 leagues, all statuses: upcoming, live, completed).
export async function GET() {
  try {
    const items = await cached("today", 120000, async () => {
      const raw = await fetchMatches({
        dates: dayRange(0, 0),
        states: new Set(["pre", "in", "post"]),
        market: "1x2",
      });
      raw.sort((a, b) => new Date(a.match.kickoffAt).getTime() - new Date(b.match.kickoffAt).getTime());
      return raw;
    });
    return NextResponse.json(
      { success: true, data: items, timestamp: new Date().toISOString() },
      { headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=60" } },
    );
  } catch (e) {
    return NextResponse.json({ success: false, error: String((e as Error)?.message ?? e) }, { status: 500 });
  }
}
