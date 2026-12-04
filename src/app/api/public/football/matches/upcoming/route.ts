import { NextResponse } from "next/server";
import { cached, dayRange, fetchMatches } from "../_lib";

export const dynamic = "force-dynamic";

// GET /api/public/football/matches/upcoming — real ESPN events, today + 7 days.
// ?featured=1 filters to the featured leagues only. No fictional fixtures.
export async function GET(req: Request) {
  try {
    const featuredOnly = new URL(req.url).searchParams.get("featured") === "1";
    const items = await cached("upcoming", 300000, async () => {
      const raw = await fetchMatches({
        dates: dayRange(0, 7),
        states: new Set(["pre"]),
        market: "1x2",
      });
      raw.sort((a, b) => new Date(a.match.kickoffAt).getTime() - new Date(b.match.kickoffAt).getTime());
      return raw;
    });
    const data = featuredOnly ? items.filter((it) => it.match.featured) : items;
    return NextResponse.json(
      { success: true, data, timestamp: new Date().toISOString() },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=60" } },
    );
  } catch (e) {
    return NextResponse.json({ success: false, error: String((e as Error)?.message ?? e) }, { status: 500 });
  }
}
