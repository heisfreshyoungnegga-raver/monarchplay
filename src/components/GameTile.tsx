import Link from "next/link";
import type { TileGame } from "@/lib/tiles";

/**
 * Game tile — ROYALE GOLD §5.4: 3:4 portrait, 16px radius, real cover
 * art filling the tile, badge pill top-left (HOT/NEW/LIVE), MAX ×n
 * pill top-right, name bottom-left over the gradient. Desktop hover:
 * lift + gold ring + Play button slides in centre; RTP / min-stake
 * live in the meta line below, so phone players always see them.
 * The whole card is the link; tap = play. No emoji tiles.
 */
const BADGE_STYLE: Record<string, { bg: string; label: string }> = {
  hot: { bg: "var(--color-gold)", label: "Hot" },
  new: { bg: "var(--color-gold-3)", label: "New" },
  live: { bg: "var(--color-live)", label: "Live" },
};

export default function GameTile({ game }: { game: TileGame }) {
  const cover = game.meta.cover;
  const badge = game.meta.badge ? BADGE_STYLE[game.meta.badge] : null;
  return (
    <article className="rg-tile">
      <Link href={`/games/${game.slug}`} style={{ display: "block", textDecoration: "none", position: "relative" }}>
        <div className="rg-tile-art">
          {cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover} alt={game.name} loading="lazy" />
          ) : (
            <div style={{ width: "100%", height: "100%", display: "grid", placeItems: "center", fontFamily: "var(--font-display)", fontSize: 40, color: "var(--gold-text)", background: "radial-gradient(120% 140% at 50% 0%, #141828, #0B0E1E 60%, #070812)" }}>
              {game.name.slice(0, 1)}
            </div>
          )}
          {badge && (
            <span className="rg-tile-badge" style={{ background: badge.bg, color: badge.label === "Live" ? "#fff" : "#231600", borderColor: "transparent" }}>
              {badge.label}
            </span>
          )}
          <span className="rg-tile-max">MAX ×{game.maxMultiplier}</span>
          <span className="rg-tile-play" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
          </span>
          <span className="rg-tile-name">{game.name}</span>
        </div>
      </Link>
      <div className="rg-tile-meta">
        <p>
          Min {game.meta.min} · RTP {game.meta.rtp} · {game.currency === "coins" ? "Coins" : "Cash"}
        </p>
        <Link href={`/games/${game.slug}`}>Play ›</Link>
      </div>
    </article>
  );
}
