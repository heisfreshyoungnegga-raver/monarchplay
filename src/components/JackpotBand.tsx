"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface Jackpot { id: string; name: string; gameSlug: string; seedAmount: number; pot: number; active: boolean }

/**
 * Jackpot band (BitStarz-inspired, obs 6) — three-card band between
 * the homepage rails. Real pots only, from GET /api/jackpots (pots
 * grow from a share of every cash stake; the owner sets the seed and
 * the share). Largest pot is the lead card (gold border); every card
 * shows its real jackpot name, pot in GH₵, game + seed, a Play link
 * and a "How to win" link to /jackpots. No collected-wins feed —
 * there is no data source for one, and inventing winners is banned.
 * When no jackpots run, one slim honest card renders instead of the
 * band — the footer Jackpots link stays as well.
 */
export default function JackpotBand() {
  const [jackpots, setJackpots] = useState<Jackpot[] | null>(null);

  useEffect(() => {
    fetch("/api/jackpots")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setJackpots(Array.isArray(d?.jackpots) ? d.jackpots : []))
      .catch(() => setJackpots([]));
  }, []);

  if (jackpots === null) return null;

  if (jackpots.length === 0) {
    return (
      <section className="rg-block" aria-label="Jackpots">
        <div className="rg-wrap">
          <div className="card" style={{ padding: 18, display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
            <span style={{ flex: "none", width: 44, height: 44, borderRadius: 999, border: "1px solid var(--border)", display: "grid", placeItems: "center", fontSize: 18 }} aria-hidden="true">♛</span>
            <div style={{ flex: 1, minWidth: 200 }}>
              <strong>Jackpots</strong>
              <p style={{ margin: "2px 0 0", color: "var(--text-2)", fontSize: 14 }}>No jackpots running right now — pots grow from a share of every cash stake.</p>
            </div>
            <Link href="/jackpots" className="btn-glass" style={{ textDecoration: "none" }}>See jackpots</Link>
          </div>
        </div>
      </section>
    );
  }

  const top = [...jackpots].sort((a, b) => b.pot - a.pot).slice(0, 3);
  return (
    <section className="rg-block" aria-label="Jackpots">
      <div className="rg-wrap">
        <div className="sec-head sec-head-row">
          <div>
            <span className="sec-tag">Jackpots</span>
            <h2>Pots growing <em>right now</em></h2>
          </div>
          <Link href="/jackpots" className="sec-more">All jackpots →</Link>
        </div>
        <div className="mp-jackpot-band">
          {top.map((j, i) => (
            <article key={j.id} className={`mp-jackpot-card${i === 0 ? " mp-jackpot-lead" : ""}`}>
              <span className="mp-jackpot-tag">{i === 0 ? "Biggest pot" : "Jackpot"}</span>
              <span className="mp-jackpot-name">{j.name}</span>
              <span className="mp-jackpot-pot">GH₵ {j.pot.toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              <p className="mp-jackpot-sub">
                {j.gameSlug === "all" ? "All games" : j.gameSlug} · seeded at GH₵ {j.seedAmount.toFixed(2)}
              </p>
              <div className="mp-jackpot-links">
                <Link href={j.gameSlug === "all" ? "/games" : `/games/${j.gameSlug}`}>Play →</Link>
                <Link href="/jackpots">How to win</Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
