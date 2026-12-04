import { NextResponse } from "next/server";
import { resolveEspnDetail } from "../../_lib";

export const dynamic = "force-dynamic";

// GET /api/public/football/matches/[id]/detail — same match as [id], kept
// as its own endpoint because the bet slip + My Bets read detail here.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const espnId = id.replace(/^espn-/, "");
    if (!/^\d+$/.test(espnId)) {
      return NextResponse.json({ success: false, error: "Match not found" }, { status: 404 });
    }
    const found = await resolveEspnDetail(espnId);
    if (found) {
      return NextResponse.json(
        { success: true, data: found.match, timestamp: new Date().toISOString() },
        { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=60" } },
      );
    }
    return NextResponse.json({ success: false, error: "Match not found" }, { status: 404 });
  } catch (e) {
    return NextResponse.json({ success: false, error: String((e as Error)?.message ?? e) }, { status: 500 });
  }
}
