"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface Promo { id: string; name: string; type: string; percent: number | null; coinAmount: number | null; cap: number | null; trigger: string | null; startAt: string; endAt: string | null }

/**
 * Promotions — Royale Gold look: one section card, offers as hairline list
 * rows. No invented amounts — every offer here was created by the owner.
 */
export default function PromotionsPage() {
  const [promos, setPromos] = useState<Promo[]>([]);
  useEffect(() => {
    fetch("/api/promotions").then((r) => r.json()).then((d) => setPromos(d.promotions ?? [])).catch(() => {});
  }, []);
  return (
    <main style={{ padding: "24px 16px 96px", maxWidth: 980, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 4 }}>
        <span
          aria-hidden="true"
          style={{ flex: "none", width: 40, height: 40, borderRadius: 8, background: "var(--accent-soft, rgba(242,194,48,.14))", color: "var(--accent-text, var(--accent, #F2C230))", display: "grid", placeItems: "center" }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M20.6 13.4L12 22 2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8zM6.5 8A1.5 1.5 0 1 0 8 6.5 1.5 1.5 0 0 0 6.5 8z" />
          </svg>
        </span>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: 28, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".02em", margin: 0 }}>Promotions</h1>
      </div>
      <p style={{ margin: "0 0 20px", color: "var(--text-2, var(--color-muted))" }}>Live offers. No invented amounts — every offer here was created by the owner.</p>
      <section className="card apx-card" style={{ padding: "6px 20px" }}>
        {promos.length === 0 && <p style={{ color: "var(--text-2, var(--color-muted))" }}>No live promotions right now. Check back soon.</p>}
        <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {promos.map((p, i) => (
            <li
              key={p.id}
              className="apx-list-row"
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 12,
                alignItems: "center",
                flexWrap: "wrap",
                padding: "14px 0",
                borderBottom: i === promos.length - 1 ? "none" : "1px solid var(--border-soft, var(--color-line-soft))",
              }}
            >
              <div style={{ minWidth: 0 }}>
                <strong style={{ fontSize: 17 }}>{p.name}</strong>
                <p style={{ margin: "4px 0 0", color: "var(--text-2, var(--color-muted))", fontSize: 13 }}>
                  {p.type === "deposit_match" ? `Deposit match ${p.percent}%${p.cap != null ? ` up to GH₵ ${p.cap}` : ""}` : p.type === "free_coins" ? `+${p.coinAmount} coins${p.trigger ? ` on ${p.trigger.replace("_", " ")}` : ""}` : `Cashback ${p.percent}%`}
                  {p.endAt ? ` · ends ${new Date(p.endAt).toLocaleDateString()}` : " · no end date"}
                </p>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flex: "none" }}>
                <span className="mp-pill mp-pill-win">Live</span>
                <Link href={p.type === "deposit_match" ? "/wallet" : "/games"} className="btn-gold" style={{ textDecoration: "none", minHeight: 44, padding: "10px 16px" }}>
                  {p.type === "deposit_match" ? "Deposit" : "Play now"}
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
