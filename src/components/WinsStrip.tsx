import Link from "next/link";
import { TILE_GAMES } from "@/lib/tiles";

/**
 * Live-wins proof strip (BitStarz-inspired, obs 4) — directly under
 * the hero. Each win is a clickable chip: small game thumbnail,
 * masked player, amount in GH₵, game name, linked to the game.
 * Data is real only, from GET /api/games/history (wins: newest first,
 * payout > stake). Renders NOTHING when there are no recent wins —
 * an empty panel would read as a mockup. No "time ago": the wins API
 * shape carries no timestamp and API routes are not changed.
 * Player names are first names only from the API; they are masked
 * further here (first two letters + •••) like the reference lobby.
 */
export interface LiveWin { name: string; amount: number; game: string }

function mask(name: string): string {
  return name.length > 3 ? `${name.slice(0, 2)}•••` : name;
}

export default function WinsStrip({ wins }: { wins: LiveWin[] }) {
  if (wins.length === 0) return null;
  return (
    <section className="rg-block" aria-label="Live wins" style={{ paddingTop: 20 }}>
      <div className="rg-wrap">
        <div className="sec-head sec-head-row" style={{ marginBottom: 10 }}>
          <div>
            <span className="sec-tag">Proof on the board</span>
            <h2 style={{ fontSize: "clamp(22px, 3vw, 30px)" }}>
              <span className="live-dot" aria-hidden="true" /> Live <em>wins</em>
            </h2>
          </div>
          <span className="gp-count">Real rounds, newest first</span>
        </div>
        <div className="mp-wins-strip">
          {wins.slice(0, 12).map((w) => {
            const game = TILE_GAMES.find((g) => g.slug === w.game);
            const href = game ? `/games/${game.slug}` : "/games";
            return (
              <Link key={`${w.name}-${w.amount}-${w.game}`} href={href} className="mp-win-chip">
                {game?.meta.cover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={game.meta.cover} alt="" className="mp-win-thumb" loading="lazy" />
                ) : (
                  <span className="mp-win-thumb-fallback" aria-hidden="true">{(game?.name ?? w.game).slice(0, 1)}</span>
                )}
                <span className="mp-win-who">
                  <b>{mask(w.name)}</b>
                  <span>on {game?.name ?? w.game}</span>
                </span>
                <span className="mp-win-amt">GH₵ {w.amount.toLocaleString("en-GH")}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
