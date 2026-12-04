"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface Jackpot { id: string; name: string; gameSlug: string; seedAmount: number; pot: number; active: boolean }

/**
 * Jackpots — Royale Gold look: one section card, pots as hairline list rows.
 * Pots grow from a share of every cash stake. The owner sets the seed
 * and the share — nothing here is invented.
 */
export default function JackpotsPage() {
  const [jackpots, setJackpots] = useState<Jackpot[]>([]);
  useEffect(() => {
    fetch("/api/jackpots").then((r) => r.json()).then((d) => setJackpots(d.jackpots ?? [])).catch(() => {});
  }, []);
  return (
    <main style={{ padding: "24px 16px 96px", maxWidth: 980, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 4 }}>
        <span
          aria-hidden="true"
          style={{ flex: "none", width: 40, height: 40, borderRadius: 8, background: "var(--accent-soft, rgba(242,194,48,.14))", color: "var(--accent-text, var(--accent, #F2C230))", display: "grid", placeItems: "center" }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M19 5h-2V3H7v2H5a2 2 0 0 0-2 2v1h18V7a2 2 0 0 0-2-2zM3 9v2h2v2H3v2h2v2H3v1a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-1h-2v-2h2v-2h-2V9h2V8H3v1zm7 4a2 2 0 1 1 2-2 2 2 0 0 1-2 2z" />
          </svg>
        </span>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: 28, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".02em", margin: 0 }}>Jackpots</h1>
      </div>
      <p style={{ margin: "0 0 20px", color: "var(--text-2, var(--color-muted))" }}>Pots grow from a share of every cash stake. The owner sets the seed and the share — nothing here is invented.</p>
      <section className="card apx-card" style={{ padding: "6px 20px" }}>
        {jackpots.length === 0 && <p style={{ color: "var(--text-2, var(--color-muted))" }}>No jackpots running right now.</p>}
        <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {jackpots.map((j, i) => (
            <li
              key={j.id}
              className="apx-list-row"
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 12,
                alignItems: "center",
                flexWrap: "wrap",
                padding: "14px 0",
                borderBottom: i === jackpots.length - 1 ? "none" : "1px solid var(--border-soft, var(--color-line-soft))",
              }}
            >
              <div style={{ minWidth: 0 }}>
                <strong style={{ fontSize: 17 }}>{j.name}</strong>
                <p style={{ margin: "4px 0 0", color: "var(--text-2, var(--color-muted))", fontSize: 13 }}>{j.gameSlug === "all" ? "All games" : j.gameSlug} · seeded at GH₵ {j.seedAmount.toFixed(2)}</p>
              </div>
              <div style={{ textAlign: "right", flex: "none" }}>
                <div style={{ fontSize: 22, fontWeight: 900, color: "var(--gold-text, var(--gold-2, var(--color-gold-2)))", fontVariantNumeric: "tabular-nums" }}>GH₵ {j.pot.toFixed(2)}</div>
                <Link href={j.gameSlug === "all" ? "/games" : `/games/${j.gameSlug}`} style={{ color: "var(--accent-text, var(--accent, #F2C230))", fontWeight: 700, fontSize: 13, display: "inline-block", minHeight: 44, lineHeight: "44px" }}>Play →</Link>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
