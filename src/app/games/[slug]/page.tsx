import Link from "next/link";
import { notFound } from "next/navigation";
import { getGame } from "@/lib/games";
import { TILE_GAMES } from "@/lib/tiles";

export const dynamic = "force-dynamic";

/** One game room shell — same shell for all 46 games: stake controls,
 * balance, provably-fair hash (Crash), history. The playable engine
 * lands in the full-rebuild phase; this shell never fakes a result. */
export default async function GameRoomPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const game = getGame(slug);
  if (!game) notFound();
  const meta = TILE_GAMES.find((g) => g.slug === slug)?.meta;
  const isCrash = ["aviator-gold", "jet-fly", "car-crash", "balloon-burst"].includes(slug);

  return (
    <div style={{ maxWidth: 760, margin: "0 auto", padding: "24px 20px 0" }}>
      <Link href="/games" style={{ color: "var(--color-gold)", fontWeight: 700, textDecoration: "none" }}>← Back to lobby</Link>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginTop: 14 }}>
        <div>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(28px, 5vw, 40px)", textTransform: "uppercase", margin: 0 }}>{game.name}</h1>
          <p style={{ margin: "6px 0 0", color: "var(--color-muted)" }}>
            Min {meta?.min ?? (game.currency === "coins" ? "5 coins" : "GH₵ 1")} · RTP {meta?.rtp ?? "95%"} · Max win ×{game.maxMultiplier} · {game.currency === "coins" ? "Coins" : "Cash"}
          </p>
        </div>
        <span style={{ flex: "none", background: "rgba(7,13,26,.85)", border: "1px solid var(--color-line-soft)", borderRadius: 999, padding: "4px 9px", fontSize: 11, fontWeight: 800 }}>{meta?.tag ?? "arcade"}</span>
      </div>

      <div className="card" style={{ marginTop: 20, minHeight: 260, display: "grid", placeItems: "center", background: "var(--color-felt)", padding: 24, textAlign: "center" }}>
        <div>
          <div style={{ fontFamily: "var(--font-display)", fontSize: 28, textTransform: "uppercase" }}>{game.name}</div>
          <p style={{ color: "var(--color-muted)", margin: "8px 0 0" }}>The playable {game.name} room lands in the full rebuild. No result is faked here.</p>
        </div>
      </div>

      <div className="card" style={{ marginTop: 14, padding: 18 }}>
        <div className="micro-label" style={{ marginBottom: 10 }}>Your stake</div>
        <div style={{ display: "flex", gap: 8 }}>
          <input className="field" inputMode="decimal" placeholder={game.currency === "coins" ? "5" : "1.00"} aria-label="Stake" />
          <span style={{ alignSelf: "center", fontWeight: 800, color: "var(--color-muted)" }}>{game.currency === "coins" ? "coins" : "GH₵"}</span>
        </div>
        <p style={{ margin: "10px 0 0", fontSize: 13, color: "var(--color-muted)" }}>Sign in to play — your balance shows here once you are signed in.</p>
        <button type="button" className="btn-gold" style={{ width: "100%", marginTop: 14 }} disabled>Play — coming in the full rebuild</button>
      </div>

      {isCrash && (
        <div className="card" style={{ marginTop: 14, padding: 18 }}>
          <div className="micro-label" style={{ marginBottom: 8 }}>Provably fair</div>
          <p style={{ margin: 0, fontSize: 14, color: "var(--color-muted)", lineHeight: 1.6 }}>
            Every Crash round is committed by HMAC-SHA256 before takeoff. The server seed is revealed only after the round finishes, so the crash point can be checked — the client never draws its own point.
          </p>
        </div>
      )}

      <div className="card" style={{ marginTop: 14, padding: 18 }}>
        <div className="micro-label" style={{ marginBottom: 8 }}>History</div>
        <p style={{ margin: 0, fontSize: 14, color: "var(--color-muted)" }}>No rounds played yet.</p>
      </div>
    </div>
  );
}
