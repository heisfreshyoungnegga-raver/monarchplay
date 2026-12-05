"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import Hero from "@/components/Hero";
import Reveal from "@/components/Reveal";
import GameTile from "@/components/GameTile";
import WinsStrip, { type LiveWin } from "@/components/WinsStrip";
import JackpotBand from "@/components/JackpotBand";
import { MatchCard } from "@/components/sports/MatchBits";
import { fetchMatches, type SportsMatch } from "@/components/sports/api";
import { TILE_GAMES, TOP_PLAYERS, ORIGINAL_SLUGS } from "@/lib/tiles";

export const dynamic = "force-dynamic";

/**
 * Homepage — ROYALE GOLD: slim hero, live-wins proof strip (real wins
 * only, directly under the hero), quick actions, featured matches
 * carousel (real feed only — empty state if the feed has nothing),
 * Originals rail, "All the games" grid with working fchip filters,
 * jackpot band (real pots only), category rails, Top Players podium
 * (real data only), how-it-works, final join band (signed-out only),
 * responsible play. Section order follows the BitStarz-inspired
 * reference layout (2026-12-05): proof early, features mid-page,
 * join band before the footer. The homepage Promotions section is
 * hidden while WELCOME_OFFER (below) is null. Full game list lives
 * on /games; wallet detail on /wallet.
 */

const QUICK: { label: string; href: string; icon: ReactNode }[] = [
  { label: "Games", href: "/games", icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="2" /><rect x="13" y="3" width="8" height="8" rx="2" /><rect x="3" y="13" width="8" height="8" rx="2" /><rect x="13" y="13" width="8" height="8" rx="2" /></svg> },
  { label: "Sports", href: "/sports", icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 3v18M3 12h18" /></svg> },
  { label: "Live", href: "/live", icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none" /><path d="M7.5 7.5a6.4 6.4 0 0 0 0 9M16.5 7.5a6.4 6.4 0 0 1 0 9M4.6 4.6a10.5 10.5 0 0 0 0 14.8M19.4 4.6a10.5 10.5 0 0 1 0 14.8" /></svg> },
  { label: "Crash", href: "/games?filter=crash", icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 2c1 4-3 5-3 9a5 5 0 0 0 10 0c0-2-1-3.5-2-5-.5 1.5-1.5 2-2.5 2 .5-2-1-5-2.5-6Z" /><path d="M12 21a3 3 0 0 1-3-3c0-1.5 1-2.5 3-3 2 .5 3 1.5 3 3a3 3 0 0 1-3 3Z" /></svg> },
  { label: "Slots", href: "/games?filter=slots", icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M8 4v16M16 4v16" /></svg> },
  { label: "My Bets", href: "/my-bets", icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></svg> },
  { label: "Booking code", href: "/my-bets#booking-code", icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V8Z" /><path d="M13 6v2M13 11v2M13 16v2" /></svg> },
  { label: "Promotions", href: "/promotions", icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.6 13.4L12 22 2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8zM6.5 8A1.5 1.5 0 1 0 8 6.5 1.5 1.5 0 0 0 6.5 8z" /></svg> },
];

const FILTERS = ["all", "cash", "coins", "crash", "slots", "table", "live"] as const;
type Filter = (typeof FILTERS)[number];

/**
 * WELCOME OFFER — still blank. Set this to { title, body } when Prince
 * confirms a real welcome offer and the homepage Promotions section
 * renders again. While null, nothing offer-related is shown to
 * visitors anywhere on the homepage. Never invent an offer here.
 */
const WELCOME_OFFER: { title: string; body: string } | null = null;

function filterGames(f: Filter) {
  if (f === "all") return TILE_GAMES;
  if (f === "cash" || f === "coins") return TILE_GAMES.filter((g) => g.currency === f);
  if (f === "crash") return TILE_GAMES.filter((g) => g.meta.tag === "crash");
  if (f === "table") return TILE_GAMES.filter((g) => g.meta.tag === "table");
  if (f === "live") return TILE_GAMES.filter((g) => g.meta.tag === "live");
  return TILE_GAMES.filter((g) => g.meta.slots);
}

function Row({ title, tag, games, href }: { title: string; tag: string; games: typeof TILE_GAMES; href: string }) {
  const rail = useRef<HTMLDivElement>(null);
  if (games.length === 0) return null;
  return (
    <Reveal>
    <section className="rg-block">
      <div className="rg-wrap">
        <div className="sec-head sec-head-row">
          <div>
            <span className="sec-tag">{tag}</span>
            <h2>{title}</h2>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button type="button" className="apx-arrow-btn" aria-label={`Scroll ${title} left`} onClick={() => rail.current?.scrollBy({ left: -420, behavior: "smooth" })}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m14 6-6 6 6 6" /></svg>
            </button>
            <button type="button" className="apx-arrow-btn" aria-label={`Scroll ${title} right`} onClick={() => rail.current?.scrollBy({ left: 420, behavior: "smooth" })}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m10 6 6 6-6 6" /></svg>
            </button>
            <Link href={href} className="sec-more">View all →</Link>
          </div>
        </div>
        <div className="rg-rail" ref={rail}>
          {games.map((g) => <GameTile key={g.slug} game={g} />)}
        </div>
      </div>
    </section>
    </Reveal>
  );
}

const DISMISSED_KEY = "mp-dismissed-announcements";
function loadDismissed(): Set<string> {
  try {
    const raw = sessionStorage.getItem(DISMISSED_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

export default function HomePage() {
  const [filter, setFilter] = useState<Filter>("all");
  const [featured, setFeatured] = useState<SportsMatch[]>([]);
  const [featuredLoaded, setFeaturedLoaded] = useState(false);
  const [liveWins, setLiveWins] = useState<LiveWin[]>([]);
  const [announcements, setAnnouncements] = useState<{ id: string; title: string; body: string }[]>([]);
  const [dismissed, setDismissed] = useState<Set<string>>(() => loadDismissed());
  const [maintenance, setMaintenance] = useState<boolean | null>(null);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const featuredRail = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchMatches("featured").then((m) => { setFeatured(m); setFeaturedLoaded(true); }).catch(() => setFeaturedLoaded(true));
    fetch("/api/games/history").then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (Array.isArray(j?.wins)) setLiveWins(j.wins);
    }).catch(() => {});
    fetch("/api/auth/me").then((r) => (r.ok ? r.json() : null)).then((j) => {
      setSignedIn(!!j?.user);
    }).catch(() => setSignedIn(false));
    fetch("/api/announcements").then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (Array.isArray(j?.announcements)) setAnnouncements(j.announcements);
    }).catch(() => {});
    fetch("/api/games/config").then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (typeof j?.maintenanceMode === "boolean") setMaintenance(j.maintenanceMode);
    }).catch(() => {});
  }, []);

  // Featured rail refetch: a match that kicked off while the tab sat
  // open must stop showing as "upcoming" without a manual refresh.
  useEffect(() => {
    const refetch = () => {
      if (document.visibilityState === "visible") {
        fetchMatches("featured").then((m) => setFeatured(m)).catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", refetch);
    window.addEventListener("focus", refetch);
    return () => {
      document.removeEventListener("visibilitychange", refetch);
      window.removeEventListener("focus", refetch);
    };
  }, []);

  const dismiss = (id: string) => {
    const next = new Set(dismissed);
    next.add(id);
    setDismissed(next);
    try { sessionStorage.setItem(DISMISSED_KEY, JSON.stringify([...next])); } catch { /* ignore */ }
  };
  const visible = announcements.filter((a) => !dismissed.has(a.id));

  const shown = filterGames(filter);
  const originals = ORIGINAL_SLUGS.map((s) => TILE_GAMES.find((g) => g.slug === s)).filter((g): g is (typeof TILE_GAMES)[number] => !!g);
  const newGames = TILE_GAMES.filter((g) => g.meta.badge === "new");
  const slots = TILE_GAMES.filter((g) => g.meta.slots);
  const table = TILE_GAMES.filter((g) => g.meta.tag === "table" || g.meta.tag === "live");
  const crash = TILE_GAMES.filter((g) => g.meta.tag === "crash");
  const arcade = TILE_GAMES.filter((g) => g.meta.tag === "arcade");

  if (maintenance) {
    return (
      <main>
        <section className="rg-block">
          <div className="rg-wrap">
            <div className="rg-maint">
              <h2>MonarchPlay is under maintenance — back soon</h2>
              <p>We are making things better. Please check back in a little while.</p>
            </div>
          </div>
        </section>
      </main>
    );
  }

  return (
    <div>
      <Hero />

      {visible.length > 0 && (
        <div className="rg-wrap rg-announce-wrap" role="region" aria-label="Announcements">
          {visible.map((a) => (
            <div key={a.id} className="rg-announce">
              <div className="rg-announce-text">
                <strong>{a.title}</strong>
                <span>{a.body}</span>
              </div>
              <button type="button" className="rg-announce-x" aria-label={`Dismiss: ${a.title}`} onClick={() => dismiss(a.id)}>×</button>
            </div>
          ))}
        </div>
      )}

      {/* Live wins proof strip (BitStarz-inspired, obs 4) — directly
          under the hero. WinsStrip renders nothing when there are no
          real recent wins; an empty panel would read as a mockup. */}
      <WinsStrip wins={liveWins} />

      {/* Quick actions */}
      <Reveal>
      <section className="rg-wrap" style={{ marginTop: 20 }}>
        <div className="card" style={{ padding: "6px 8px" }}>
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
      </Reveal>

      {/* Featured matches — real feed only */}
      <Reveal>
      <section className="rg-block">
        <div className="rg-wrap">
          <div className="sec-head sec-head-row">
            <div>
              <span className="sec-tag">Sportsbook</span>
              <h2>Featured <em>matches</em></h2>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <button type="button" className="apx-arrow-btn" aria-label="Scroll featured matches left" onClick={() => featuredRail.current?.scrollBy({ left: -420, behavior: "smooth" })}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m14 6-6 6 6 6" /></svg>
              </button>
              <button type="button" className="apx-arrow-btn" aria-label="Scroll featured matches right" onClick={() => featuredRail.current?.scrollBy({ left: 420, behavior: "smooth" })}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m10 6 6 6-6 6" /></svg>
              </button>
              <Link href="/sports" className="sec-more">All matches →</Link>
            </div>
          </div>
          {!featuredLoaded ? (
            <div className="rg-rail" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="mp-skeleton" style={{ width: "min(78vw,300px)", height: 132, flex: "none" }} />
              ))}
            </div>
          ) : featured.length === 0 ? (
            <div className="card" style={{ padding: 20 }}>
              <p style={{ margin: 0, color: "var(--text-2)", fontSize: 14 }}>No featured matches right now — the full list is on the sports page.</p>
              <Link href="/sports" className="btn-gold" style={{ textDecoration: "none", marginTop: 12 }}>Browse upcoming matches</Link>
            </div>
          ) : (
            <div className="rg-rail" ref={featuredRail} style={{ paddingBottom: 6 }}>
              {featured.map((m) => <MatchCard key={m.id} match={m} />)}
            </div>
          )}
        </div>
      </section>
      </Reveal>

      <Row title="MonarchPlay Originals" tag="House games" games={originals} href="/games?filter=crash" />

      {/* All the games — fchip filters + grid. Wide wrap so the grid
          tests 7–8 per row on desktop (obs 1); 16 shown, the rest live
          on /games. */}
      <Reveal>
      <section className="rg-block" id="games">
        <div className="rg-wrap-wide">
          <div className="sec-head">
            <span className="sec-tag">The floor</span>
            <h2>All the <em>games</em></h2>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 14 }} role="group" aria-label="Filter games">
            {FILTERS.map((f) => (
              <button key={f} type="button" className="fchip" aria-pressed={filter === f} onClick={() => setFilter(f)}>
                {f === "all" ? "All games" : f === "cash" ? "Cash · GH₵" : f === "coins" ? "Coins" : f === "crash" ? "Crash" : f === "slots" ? "Slots" : f === "table" ? "Table" : "Live"}
              </button>
            ))}
            <span className="gp-count">{shown.length} of {TILE_GAMES.length} games</span>
          </div>
          <div className="rg-games-grid">
            {shown.slice(0, 16).map((g) => <GameTile key={g.slug} game={g} />)}
          </div>
          {shown.length === 0 && (
            <div className="card" style={{ padding: 24, textAlign: "center", marginTop: 4 }}>
              <p style={{ margin: "0 0 12px", fontWeight: 700 }}>No games match that filter.</p>
              <button type="button" className="btn-gold" onClick={() => setFilter("all")}>Clear filters</button>
            </div>
          )}
          {shown.length > 16 && (
            <div style={{ marginTop: 16, textAlign: "center" }}>
              <Link href="/games" className="btn-glass" style={{ textDecoration: "none" }}>Show all {shown.length} games</Link>
            </div>
          )}
        </div>
      </section>
      </Reveal>

      {/* Jackpot band (BitStarz-inspired, obs 6) — real pots only,
          between the rails. Honest slim card when none run. */}
      <Reveal>
        <JackpotBand />
      </Reveal>

      <Row title="New games" tag="Fresh on the floor" games={newGames} href="/games" />
      <Row title="Slots" tag="Spin" games={slots} href="/games?filter=slots" />
      <Row title="Table games" tag="Cards & wheels" games={table} href="/games?filter=table" />
      <Row title="Crash games" tag="High multipliers" games={crash} href="/games?filter=crash" />
      <Row title="Arcade" tag="Quick play" games={arcade} href="/games?filter=arcade" />

      {/* Promotions — hidden until a real offer exists. The welcome
          offer is still blank (Prince has not confirmed one): keep the
          section in code behind WELCOME_OFFER (module level, below)
          and render nothing offer-related to visitors until then. */}
      {WELCOME_OFFER !== null && (
      <Reveal>
      <section className="rg-block" id="promos">
        <div className="rg-wrap">
          <div className="sec-head">
            <span className="sec-tag">Promotions</span>
            <h2>More play for <em>your money</em></h2>
          </div>
          <article className="promo-gold">
            <div>
              <div className="big">{WELCOME_OFFER.title}</div>
              <p>{WELCOME_OFFER.body}</p>
            </div>
            <Link className="btn" href="/promotions">See promotions</Link>
          </article>
        </div>
      </section>
      </Reveal>
      )}

      {/* Top players — real data only. The live-wins feed moved to the
          proof strip directly under the hero (obs 4), so the podium
          stands alone here. */}
      <Reveal>
      <section className="rg-block" id="top-players">
        <div className="rg-wrap">
          <div className="sec-head">
            <span className="sec-tag">Leaderboard</span>
            <h2>This week&rsquo;s <em>top players</em></h2>
          </div>
          <div className="card" style={{ padding: "8px 16px" }}>
            {TOP_PLAYERS.length === 0 ? (
              <p style={{ margin: "12px 0", color: "var(--text-2)", fontSize: 14 }}>No top players yet — be the first on the board.</p>
            ) : (
              <div className="lb-table" role="table" aria-label="Top players this week">
                {TOP_PLAYERS.map((p, i) => (
                  <div key={p.name} className={`lb-row${i < 3 ? " lb-top3" : ""}`} role="row">
                    <span className="lb-rank" role="cell">{String(i + 1).padStart(2, "0")}</span>
                    <span className="lb-ava" aria-hidden="true">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 8l4.5 3.5L12 5l4.5 6.5L21 8l-1.8 10.2a1 1 0 0 1-1 .8H5.8a1 1 0 0 1-1-.8L3 8z" /></svg>
                    </span>
                    <span className="lb-who" role="cell"><b>{p.name}</b><span>{p.game}</span></span>
                    <span className="lb-amt" role="cell">GH₵ {p.amount.toLocaleString("en-GH")}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
      </Reveal>

      {/* How it works */}
      <Reveal>
      <section className="rg-block" id="how">
        <div className="rg-wrap">
          <div className="sec-head">
            <span className="sec-tag">Start to cash-out</span>
            <h2>Three moves, <em>that&rsquo;s it</em></h2>
          </div>
          <div className="how-strip">
            {[
              ["01", "Deposit", "Top up with MoMo — MTN, Telecel, AirtelTigo."],
              ["02", "Play", "Stakes from GH₵ 1. Every game shows its RTP."],
              ["03", "Cash out", "Withdraw to the same MoMo number."],
            ].map(([n, t, d]) => (
              <article key={n} className="how-step">
                <span className="how-num" aria-hidden="true">{n}</span>
                <h3>{t}</h3>
                <p>{d}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      </Reveal>

      {/* Final join band (BitStarz-inspired, obs 7) — signed-out
          visitors only. The button opens the header's register modal
          via the monarchplay:open-auth event (Shell listens); no offer
          is promised — the welcome offer is still blank. */}
      {signedIn === false && (
      <Reveal>
      <section className="rg-block">
        <div className="rg-wrap">
          <article className="promo-gold">
            <div>
              <div className="big">Ready to play like royalty?</div>
              <p>46 games, live sports, MoMo in and out — MTN, Telecel &amp; AirtelTigo.</p>
            </div>
            <button type="button" className="btn" onClick={() => window.dispatchEvent(new CustomEvent("monarchplay:open-auth"))}>
              Join MonarchPlay
            </button>
          </article>
        </div>
      </section>
      </Reveal>
      )}

      {/* Responsible play — one line */}
      <Reveal>
      <section className="rg-block">
        <div className="rg-wrap">
          <div className="card" style={{ padding: 18, display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
            <span style={{ flex: "none", width: 44, height: 44, borderRadius: 999, border: "1px solid var(--border)", display: "grid", placeItems: "center", fontWeight: 800, fontSize: 13 }}>18+</span>
            <div>
              <strong>Play responsibly</strong>
              <p style={{ margin: "2px 0 0", color: "var(--text-2)", fontSize: 14 }}>Set a limit before you start. Never chase losses. Self-exclude anytime in Settings.</p>
            </div>
            <Link href="/settings" className="btn-glass" style={{ textDecoration: "none", marginLeft: "auto" }}>Set limits</Link>
          </div>
        </div>
      </section>
      </Reveal>
    </div>
  );
}
