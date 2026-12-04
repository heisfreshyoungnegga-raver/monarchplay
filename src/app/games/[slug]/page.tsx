import Link from "next/link";
import { notFound } from "next/navigation";
import { getGame, type Currency } from "@/lib/games";
import { TILE_GAMES } from "@/lib/tiles";
import CrashRoom from "@/components/games/CrashRoom";
import ChanceRoom from "@/components/games/ChanceRoom";
import SkillRoom from "@/components/games/SkillRoom";
import TriviaRoom from "@/components/games/TriviaRoom";
import HistoryRail from "@/components/games/HistoryRail";

export const dynamic = "force-dynamic";

const CRASH_SLUGS = new Set(["aviator-gold", "jet-fly", "car-crash", "balloon-burst"]);

const SKILL_SLUGS = new Set([
  "fruit-ninja",
  "candy-crush",
  "tetris",
  "whack-a-mole",
  "memory-match",
  "snake",
  "2048",
  "bingo-blitz",
  "brick-breaker",
  "stack-tower",
  "bubble-shooter",
  "bullseye-darts",
  "connect-four",
  "rocket-shooter",
]);

/** Min stake from the tile meta ("GH₵ 1", "5 coins", "GH₵ 10" …). */
function parseMin(min: string | undefined, currency: Currency): number {
  const fallback = currency === "coins" ? 5 : 1;
  if (!min) return fallback;
  const match = min.match(/[\d.]+/);
  const n = match ? Number(match[0]) : NaN;
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/** Playable game arena: ApexBet header row (icon chip + name + badge +
 * RTP/min meta), the room in a section card — felt tint ONLY for
 * table/live rooms — provably-fair strip for crash games, and the last
 * 10 rounds below. Every outcome comes from the server — nothing on
 * this page is faked. */
export default async function GameRoomPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const game = getGame(slug);
  if (!game) notFound();
  const meta = TILE_GAMES.find((g) => g.slug === slug)?.meta;
  const minStake = parseMin(meta?.min, game.currency);
  const rtp = meta?.rtp ?? "95%";
  const isCrash = CRASH_SLUGS.has(slug);
  const family = isCrash ? "crash" : slug === "trivia" ? "trivia" : SKILL_SLUGS.has(slug) ? "skill" : "chance";
  const isTable = meta?.tag === "table" || meta?.tag === "live";

  return (
    <div style={{ maxWidth: 760, margin: "0 auto", padding: "24px 20px 120px" }}>
      <Link href="/games" style={{ color: "var(--accent-text, var(--accent, #2563EB))", fontWeight: 700, textDecoration: "none" }}>← Back to lobby</Link>

      {/* Header row: icon chip + name + badge + meta */}
      <div style={{ display: "flex", gap: 14, alignItems: "flex-start", marginTop: 14 }}>
        <span
          aria-hidden="true"
          style={{
            flex: "none",
            width: 44,
            height: 44,
            borderRadius: 8,
            background: "var(--accent-soft, rgba(59,130,246,.14))",
            color: "var(--accent-text, var(--accent, #2563EB))",
            display: "grid",
            placeItems: "center",
          }}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M8 5v14l11-7L8 5z" />
          </svg>
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(24px, 5vw, 32px)", fontWeight: 800, textTransform: "uppercase", letterSpacing: ".02em", margin: 0 }}>
              {game.name}
            </h1>
            <span
              style={{
                flex: "none",
                background: "var(--bg-odds, rgba(238,244,255,.04))",
                border: "1px solid var(--border-soft, var(--color-line-soft))",
                borderRadius: 999,
                padding: "4px 10px",
                fontSize: 11,
                fontWeight: 800,
                textTransform: "uppercase",
                letterSpacing: ".04em",
                color: "var(--text-2, var(--color-muted))",
              }}
            >
              {meta?.tag ?? "arcade"}
            </span>
          </div>
          <p style={{ margin: "6px 0 0", color: "var(--text-2, var(--color-muted))", fontSize: 14 }}>
            Min {meta?.min ?? (game.currency === "coins" ? "5 coins" : "GH₵ 1")} · RTP {rtp} · Max win ×{game.maxMultiplier} · {game.currency === "coins" ? "Coins" : "Cash"}
          </p>
        </div>
      </div>

      <div
        className="card apx-card"
        style={{
          marginTop: 20,
          padding: 16,
          ...(isTable ? { background: "var(--color-felt)" } : {}),
        }}
      >
        {family === "crash" && <CrashRoom game={game} minStake={minStake} rtp={rtp} />}
        {family === "chance" && <ChanceRoom game={game} minStake={minStake} rtp={rtp} />}
        {family === "skill" && <SkillRoom game={game} minStake={minStake} rtp={rtp} />}
        {family === "trivia" && <TriviaRoom game={game} minStake={minStake} rtp={rtp} />}
      </div>

      {isCrash && (
        <div className="card apx-card" style={{ marginTop: 14, padding: 18 }}>
          <div className="micro-label" style={{ marginBottom: 8 }}>Provably fair</div>
          <p style={{ margin: 0, fontSize: 14, color: "var(--text-2, var(--color-muted))", lineHeight: 1.6 }}>
            Every Crash round is committed by HMAC-SHA256 before takeoff: the round hash, client seed and nonce are shown
            in the room above, and the server seed is revealed only after the round finishes — so the crash point can be
            recomputed and checked. The client never draws its own point.
          </p>
        </div>
      )}

      <HistoryRail />
    </div>
  );
}
