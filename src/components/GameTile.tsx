import Link from "next/link";
import type { TileGame } from "@/lib/tiles";

/**
 * Game tile — info BELOW the cover, full-width Play button at the card
 * bottom. (Royale Gold used a hover overlay Play button; this layout
 * puts the action where a thumb already is.)
 */
export default function GameTile({ game }: { game: TileGame }) {
  const cover = game.meta.cover;
  return (
    <article className="card" style={{ overflow: "hidden", display: "flex", flexDirection: "column", borderRadius: 16 }}>
      <Link href={`/games/${game.slug}`} style={{ display: "block", textDecoration: "none" }}>
        <div style={{ position: "relative", aspectRatio: "3 / 4", background: "var(--color-steel-2)", overflow: "hidden" }}>
          {cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover} alt={game.name} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
          ) : (
            <div style={{ width: "100%", height: "100%", display: "grid", placeItems: "center", fontFamily: "var(--font-display)", fontSize: 40, color: "var(--color-gold-2)", background: "radial-gradient(120% 140% at 50% 0%, #123a5c, #0E1A2E 60%, #070D1A)" }}>
              {game.name.slice(0, 1)}
            </div>
          )}
          <span style={{ position: "absolute", top: 8, left: 8, background: "rgba(7,13,26,.85)", border: "1px solid var(--color-line-soft)", borderRadius: 999, padding: "4px 9px", fontSize: 11, fontWeight: 800, color: "var(--color-ice)" }}>
            {game.meta.tag}
          </span>
          {game.meta.badge && (
            <span style={{ position: "absolute", top: 8, right: 8, background: "var(--color-live)", borderRadius: 999, padding: "4px 9px", fontSize: 11, fontWeight: 800, color: "#fff", textTransform: "uppercase" }}>
              {game.meta.badge}
            </span>
          )}
        </div>
      </Link>
      <div style={{ padding: 12, display: "flex", flexDirection: "column", gap: 4, flex: 1 }}>
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{game.name}</h3>
        <p style={{ margin: 0, fontSize: 13, color: "var(--color-muted)" }}>
          Min {game.meta.min} · RTP {game.meta.rtp} · {game.currency === "coins" ? "Coins" : "Cash"}
        </p>
        <p style={{ margin: "2px 0 0", fontSize: 13, color: "var(--color-gold-2)", fontWeight: 700 }}>{game.meta.mult}</p>
        <Link href={`/games/${game.slug}`} className="btn-gold" style={{ marginTop: "auto", paddingTop: 10, minHeight: 44, textDecoration: "none", fontSize: 14 }}>
          Play
        </Link>
      </div>
    </article>
  );
}
