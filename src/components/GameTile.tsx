import Link from "next/link";
import type { TileGame } from "@/lib/tiles";

/**
 * Game tile — APEX LOOK: an ApexBet casino card. Full-bleed 16/10 art with
 * a dark gradient at the bottom; HOT/NEW/LIVE pill top-left; MAX ×n pill
 * top-right; name white bottom-left over the gradient; green player count
 * bottom-right (inherited v48 tile data — reused, never invented). One slim
 * meta line below the art. The whole card is the link; tap = play. No
 * circular Play button, no meter, no portrait layout.
 */
const BADGE_STYLE: Record<string, { bg: string; label: string }> = {
  hot: { bg: "var(--hot)", label: "Hot" },
  new: { bg: "var(--accent)", label: "New" },
  live: { bg: "var(--live)", label: "Live" },
};

export default function GameTile({ game }: { game: TileGame }) {
  const cover = game.meta.cover;
  const badge = game.meta.badge ? BADGE_STYLE[game.meta.badge] : null;
  return (
    <article
      className="apx-card"
      style={{ overflow: "hidden", display: "flex", flexDirection: "column", padding: 0 }}
    >
      <Link href={`/games/${game.slug}`} style={{ display: "block", textDecoration: "none", position: "relative" }}>
        <div style={{ position: "relative", aspectRatio: "16 / 10", background: "var(--bg-card-2)", overflow: "hidden" }}>
          {cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover} alt={game.name} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
          ) : (
            <div style={{ width: "100%", height: "100%", display: "grid", placeItems: "center", fontFamily: "var(--font-display)", fontSize: 40, color: "var(--gold-text)", background: "radial-gradient(120% 140% at 50% 0%, #123a5c, #0E1A2E 60%, #070D1A)" }}>
              {game.name.slice(0, 1)}
            </div>
          )}
          {/* Bottom gradient for the overlaid name + count */}
          <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, transparent 55%, rgba(0,0,0,.72))" }} />
          {badge && (
            <span style={{ position: "absolute", top: 8, left: 8, background: badge.bg, borderRadius: 999, padding: "3px 9px", fontSize: 10, fontWeight: 800, color: "#fff", textTransform: "uppercase", letterSpacing: "0.04em" }}>
              {badge.label}
            </span>
          )}
          <span style={{ position: "absolute", top: 8, right: 8, background: "rgba(7,13,26,.78)", borderRadius: 999, padding: "3px 9px", fontSize: 11, fontWeight: 800, color: "#fff" }}>
            MAX ×{game.maxMultiplier}
          </span>
          <span style={{ position: "absolute", left: 10, bottom: 8, fontSize: 14, fontWeight: 800, color: "#fff", textShadow: "0 1px 4px rgba(0,0,0,.6)" }}>
            {game.name}
          </span>
          <span style={{ position: "absolute", right: 10, bottom: 9, fontSize: 12, fontWeight: 700, color: "#3ED97E", textShadow: "0 1px 4px rgba(0,0,0,.6)", display: "inline-flex", alignItems: "center", gap: 4 }}>
            <span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: 999, background: "#3ED97E", display: "inline-block" }} />
            {game.meta.players.toLocaleString()}
          </span>
        </div>
      </Link>
      <div style={{ padding: "10px 12px 12px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <p style={{ margin: 0, fontSize: 12, color: "var(--text-2)" }}>
          Min {game.meta.min} · RTP {game.meta.rtp} · {game.currency === "coins" ? "Coins" : "Cash"}
        </p>
        <Link href={`/games/${game.slug}`} style={{ color: "var(--accent-text)", fontWeight: 700, fontSize: 12, textDecoration: "none", whiteSpace: "nowrap" }}>
          Play ›
        </Link>
      </div>
    </article>
  );
}
