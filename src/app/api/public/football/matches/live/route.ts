import { NextResponse } from "next/server";
import { cached, dayRange, fetchMatches } from "../_lib";

export const dynamic = "force-dynamic";

// GET /api/public/football/matches/live — matches in play right now (ESPN, today).
export async function GET() {
  try {
    const items = await cached("live", 30000, async () => {
      const raw = await fetchMatches({
        dates: dayRange(-1, 0),
        states: new Set(["in"]),
        market: "match_result",
      });
      raw.sort((a, b) => new Date(a.match.kickoffAt).getTime() - new Date(b.match.kickoffAt).getTime());
      return raw;
    });
    return NextResponse.json(
      { success: true, data: items, timestamp: new Date().toISOString() },
      { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=30" } },
    );
  } catch (e) {
    return NextResponse.json({ success: false, error: String((e as Error)?.message ?? e) }, { status: 500 });
  }
}
