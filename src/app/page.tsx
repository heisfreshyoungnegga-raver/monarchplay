"use client";

import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import Hero from "@/components/Hero";
import GameTile from "@/components/GameTile";
import SectionHead from "@/components/SectionHead";
import { GAMES_PAGE_GAMES, TILE_GAMES, LIVE_WINS, TOP_PLAYERS } from "@/lib/tiles";

export const dynamic = "force-dynamic";

/**
 * Homepage — APEX LOOK: ApexBet's section order, in Sapphire Court.
 * Header → hero banner → quick-actions card → CASINO GAMES section card
 * (horizontal rail) → FEATURED GAMES card (filter pills + arrows + rail)
 * → LIVE WINS card → HOW IT WORKS card → dark CTA card. One centred
 * 1040px column, generous white space, hairlines, soft 12px radii.
 * No spotlight card, no gold CTA band, no left sidebar.
 */
const QUICK: { label: string; href: string; icon: ReactNode }[] = [
  { label: "Games", href: "/games", icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="2" /><rect x="13" y="3" width="8" height="8" rx="2" /><rect x="3" y="13" width="8" height="8" rx="2" /><rect x="13" y="13" width="8" height="8" rx="2" /></svg> },
  { label: "Crash", href: "/games?filter=crash", icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 2c1 4-3 5-3 9a5 5 0 0 0 10 0c0-2-1-3.5-2-5-.5 1.5-1.5 2-2.5 2 .5-2-1-5-2.5-6Z" /><path d="M12 21a3 3 0 0 1-3-3c0-1.5 1-2.5 3-3 2 .5 3 1.5 3 3a3 3 0 0 1-3 3Z" /></svg> },
  { label: "Slots", href: "/games?filter=slots", icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M8 4v16M16 4v16" /></svg> },
  { label: "Table", href: "/games?filter=table", icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="6" width="13" height="14" rx="2" /><rect x="8" y="4" width="13" height="14" rx="2" /></svg> },
  { label: "Coin Games", href: "/games?filter=coins", icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4.5" /></svg> },
  { label: "All", href: "/games", icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="5" r="1.8" /><circle cx="12" cy="5" r="1.8" /><circle cx="19" cy="5" r="1.8" /><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /><circle cx="5" cy="19" r="1.8" /><circle cx="12" cy="19" r="1.8" /><circle cx="19" cy="19" r="1.8" /></svg> },
];

const FEATURED_FILTERS = [
  { key: "all", label: "All" },
  { key: "crash", label: "Crash" },
  { key: "slots", label: "Slots" },
  { key: "table", label: "Table" },
  { key: "arcade", label: "Arcade" },
] as const;
type FeaturedFilter = (typeof FEATURED_FILTERS)[number]["key"];

function filterFeatured(f: FeaturedFilter) {
  if (f === "all") return TILE_GAMES;
  if (f === "crash") return TILE_GAMES.filter((g) => g.meta.tag === "crash");
  if (f === "slots") return TILE_GAMES.filter((g) => g.meta.slots);
  if (f === "table") return TILE_GAMES.filter((g) => g.meta.tag === "table" || g.meta.tag === "live");
  return TILE_GAMES.filter((g) => g.meta.tag === "arcade");
}

export default function HomePage() {
  const [featuredFilter, setFeaturedFilter] = useState<FeaturedFilter>("all");
  const featuredRail = useRef<HTMLDivElement>(null);
  const casinoRail = useRef<HTMLDivElement>(null);
  const scrollRail = (ref: React.RefObject<HTMLDivElement | null>, dir: 1 | -1) =>
    ref.current?.scrollBy({ left: dir * 420, behavior: "smooth" });

  const featured = filterFeatured(featuredFilter).slice(0, 12);
  const casino = TILE_GAMES.slice(0, 12);

  return (
    <div>
      <Hero />

      {/* Quick actions — ApexBet's 6-column strip, MonarchPlay categories */}
      <section className="apx-wrap" style={{ marginTop: 16 }}>
        <div className="apx-card" style={{ padding: "6px 8px" }}>
          <div className="apx-quick">
            {QUICK.map((a) => (
              <Link key={a.label} href={a.href}>
                <span className="apx-quick-icon" aria-hidden="true">{a.icon}</span>
                {a.label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Casino games — section card + horizontal rail */}
      <section className="apx-wrap" style={{ marginTop: 16 }}>
        <div className="apx-card" style={{ padding: "16px 16px 4px" }}>
          <SectionHead title="Casino Games" count={TILE_GAMES.length} href="/games" icon="dice"
            onPrev={() => scrollRail(casinoRail, -1)} onNext={() => scrollRail(casinoRail, 1)} />
          <div className="apx-rail" ref={casinoRail}>
            {casino.map((g) => <GameTile key={g.slug} game={g} />)}
          </div>
        </div>
      </section>

      {/* Featured games — trophy header, filter pills, rail */}
      <section className="apx-wrap" style={{ marginTop: 16 }}>
        <div className="apx-card" style={{ padding: "16px 16px 4px" }}>
          <SectionHead title="Featured Games" href="/games" icon="trophy"
            onPrev={() => scrollRail(featuredRail, -1)} onNext={() => scrollRail(featuredRail, 1)}
            extra={<span style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.06em", color: "var(--accent-text)", textTransform: "uppercase" }}>Top picks</span>} />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
            {FEATURED_FILTERS.map((f) => (
              <button key={f.key} type="button" className="apx-pill" aria-pressed={featuredFilter === f.key}
                onClick={() => setFeaturedFilter(f.key)}>{f.label}</button>
            ))}
          </div>
          <div className="apx-rail" ref={featuredRail}>
            {featured.map((g) => <GameTile key={g.slug} game={g} />)}
          </div>
        </div>
      </section>

      {/* Live wins — honest empty state, no invented wins */}
      <section className="apx-wrap" style={{ marginTop: 16 }}>
        <div className="apx-card" style={{ padding: 16 }}>
          <SectionHead title="Live Wins" href="/games" icon="bolt" />
          {LIVE_WINS.length === 0 ? (
            <p style={{ margin: "4px 0 0", color: "var(--text-2)", fontSize: 14 }}>No wins on the board yet — be the first.</p>
          ) : (
            <div className="mp-ticker-track">
              {[...LIVE_WINS, ...LIVE_WINS].map((w, i) => (
                <span key={i} style={{ fontSize: 14 }}><b style={{ color: "var(--gold-text)" }}>{w.name}</b> won GH₵ {w.amount.toLocaleString()} on {w.game}</span>
              ))}
            </div>
          )}
          {TOP_PLAYERS.length > 0 && (
            <p style={{ margin: "10px 0 0", color: "var(--text-2)", fontSize: 14 }}>
              Top player: {TOP_PLAYERS[0].name} — GH₵ {TOP_PLAYERS[0].amount.toLocaleString()} on {TOP_PLAYERS[0].game}
            </p>
          )}
        </div>
      </section>

      {/* How it works — a real sequence, numbered strip */}
      <section className="apx-wrap" style={{ marginTop: 16 }}>
        <div className="apx-card" style={{ padding: 16 }}>
          <SectionHead title="Start in minutes" href="/games" icon="star" />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12 }}>
            {[
              ["1", "Create your account", "Email, password, done."],
              ["2", "Deposit with MoMo", "MTN, Telecel or AirtelTigo."],
              ["3", "Play and win", "Cash out to MoMo."],
            ].map(([n, t, d]) => (
              <div key={n} style={{ textAlign: "center", padding: "4px" }}>
                <span style={{ width: 36, height: 36, borderRadius: 999, background: "var(--accent)", color: "#fff", fontWeight: 800, display: "inline-grid", placeItems: "center" }}>{n}</span>
                <div style={{ fontWeight: 800, marginTop: 10, fontSize: 14 }}>{t}</div>
                <div style={{ fontSize: 12, color: "var(--text-2)", marginTop: 2 }}>{d}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Dark CTA card — dark in both themes */}
      <section className="apx-wrap" style={{ marginTop: 16 }}>
        <div className="apx-cta" style={{ padding: "28px 24px", display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(24px, 4vw, 34px)", textTransform: "uppercase", margin: 0, lineHeight: 1, color: "#fff" }}>
              Ready to play like <span style={{ color: "#FFD964" }}>royalty?</span>
            </h2>
            <p style={{ margin: "8px 0 0", fontWeight: 600, color: "rgba(238,244,255,.75)", fontSize: 14 }}>
              Browse all {GAMES_PAGE_GAMES.length} games — cash in GH₵, coins for play.
            </p>
          </div>
          <Link href="/games" className="apx-btn-primary" style={{ textDecoration: "none" }}>Browse all games</Link>
        </div>
      </section>
    </div>
  );
}
