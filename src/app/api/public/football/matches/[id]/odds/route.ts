import { NextResponse } from "next/server";
import { espnIndex, resolveEspnDetail } from "../../_lib";

export const dynamic = "force-dynamic";

// GET /api/public/football/matches/[id]/odds — the 1X2 odds for one match.
// { success, data: { match_result: [{ bookmaker, market, selection, odd }] } }
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const espnId = id.replace(/^espn-/, "");
    if (!/^\d+$/.test(espnId)) {
      return NextResponse.json({ success: false, error: "Match not found" }, { status: 404 });
    }
    const key = "espn-" + espnId;
    const hit = espnIndex.get(key);
    const found = hit ?? (await resolveEspnDetail(espnId));
    if (found) {
      return NextResponse.json(
        {
          success: true,
          data: { match_result: found.odds.map((o) => ({ ...o, market: "match_result" })) },
          timestamp: new Date().toISOString(),
        },
        { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=60" } },
      );
    }
    return NextResponse.json({ success: false, error: "Match not found" }, { status: 404 });
  } catch (e) {
    return NextResponse.json({ success: false, error: String((e as Error)?.message ?? e) }, { status: 500 });
  }
}
