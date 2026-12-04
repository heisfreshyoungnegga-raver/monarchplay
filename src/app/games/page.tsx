"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import GameTile from "@/components/GameTile";
import { GAMES_PAGE_GAMES } from "@/lib/tiles";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "cash", label: "Cash" },
  { key: "coins", label: "Coins" },
  { key: "crash", label: "Crash" },
  { key: "slots", label: "Slots" },
  { key: "table", label: "Table" },
  { key: "arcade", label: "Arcade" },
  { key: "live", label: "Live" },
] as const;

type FilterKey = (typeof FILTERS)[number]["key"];

function matches(g: (typeof GAMES_PAGE_GAMES)[number], filter: FilterKey) {
  if (filter === "all") return true;
  if (filter === "cash") return g.currency === "cash";
  if (filter === "coins") return g.currency === "coins";
  if (filter === "slots") return !!g.meta.slots;
  if (filter === "table") return g.meta.tag === "table" || g.meta.tag === "live";
  return g.meta.tag === filter;
}

/**
 * Games lobby — Royale Gold look: header card (title + count), sticky filter
 * bar (search + filter pills + sort), then a 2/3/4-column grid of Royale Gold
 * tiles. Honest empty state. No spotlight card — the header card is the
 * entry point, matching the §7 lobby brief.
 */
function GamesPageInner() {
  const searchParams = useSearchParams();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [sort, setSort] = useState<"name" | "max" | "min">("name");

  const list = useMemo(() => {
    const out = GAMES_PAGE_GAMES.filter((g) => matches(g, filter) && g.name.toLowerCase().includes(q.trim().toLowerCase()));
    if (sort === "name") out.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "max") out.sort((a, b) => b.maxMultiplier - a.maxMultiplier);
    if (sort === "min") out.sort((a, b) => a.meta.min.localeCompare(b.meta.min));
    return out;
  }, [q, filter, sort]);

  return (
    <div style={{ maxWidth: 1040, margin: "0 auto", padding: "24px 20px 96px" }}>
      {/* Header card */}
      <section className="card apx-card" style={{ padding: "18px 20px", display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
        <span
          aria-hidden="true"
          style={{
            flex: "none",
            width: 40,
            height: 40,
            borderRadius: 8,
            background: "var(--accent-soft, rgba(242,194,48,.14))",
            color: "var(--accent-text, var(--accent, #F2C230))",
            display: "grid",
            placeItems: "center",
          }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M6 12h4v-4h4V4H6v8zm10 8h4v-4h-4v4zM6 20h4v-4H6v4zm10-8h4v-4h-4v4zM14 12h4V8h-4v4z" />
          </svg>
        </span>
        <div style={{ flex: 1, minWidth: 160 }}>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: 20, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".02em", margin: 0 }}>
            Games
          </h1>
          <p style={{ margin: "2px 0 0", color: "var(--text-2, var(--color-muted))", fontSize: 14 }}>
            {GAMES_PAGE_GAMES.length} games — cash in GH₵, coins for play.
          </p>
        </div>
        <span
          style={{
            padding: "6px 12px",
            borderRadius: 999,
            background: "var(--accent-soft, rgba(242,194,48,.14))",
            color: "var(--accent-text, var(--accent, #F2C230))",
            fontSize: 13,
            fontWeight: 800,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {list.length} of {GAMES_PAGE_GAMES.length}
        </span>
      </section>

      {/* Filter bar (not sticky — the sticky version covered card tops while scrolling) */}
      <div
        className="mp-sticky-bar"
        style={{
          background: "var(--bg-header, var(--color-navy-2))",
          borderBottom: "1px solid var(--border-soft, var(--color-line-soft))",
        }}
      >
        <input
          className="field apx-field"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search games…"
          aria-label="Search games"
          autoFocus={searchParams.get("focus") === "search"}
        />
        <div style={{ display: "flex", gap: 8, overflowX: "auto", padding: "12px 0 0", scrollbarWidth: "none", alignItems: "center" }}>
          {FILTERS.map((f) => {
            const active = filter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                className="apx-pill"
                onClick={() => setFilter(f.key)}
                aria-pressed={active}
                style={{
                  flex: "none",
                  minHeight: 44,
                  padding: "7px 16px",
                  borderRadius: 999,
                  border: "1px solid var(--border, var(--color-line-gold))",
                  background: active ? "var(--accent, #F2C230)" : "transparent",
                  color: active ? "#231600" : "var(--text-2, var(--color-muted))",
                  fontWeight: 800,
                  cursor: "pointer",
                  fontSize: 13,
                }}
              >
                {f.label}
              </button>
            );
          })}
          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "var(--text-2, var(--color-muted))", marginLeft: "auto", flex: "none" }}>
            Sort
            <select
              className="field apx-field"
              style={{ width: "auto", padding: "7px 9px", fontSize: 13, minHeight: 44 }}
              value={sort}
              onChange={(e) => setSort(e.target.value as "name" | "max" | "min")}
              aria-label="Sort games"
            >
              <option value="name">Name A–Z</option>
              <option value="max">Highest max win</option>
              <option value="min">Lowest min stake</option>
            </select>
          </label>
        </div>
      </div>

      {list.length === 0 ? (
        <div className="card apx-card" style={{ padding: 28, textAlign: "center", marginTop: 18 }}>
          <p style={{ margin: "0 0 14px", fontWeight: 700 }}>No games match that filter.</p>
          <button type="button" className="btn-gold apx-btn-primary" onClick={() => { setQ(""); setFilter("all"); }}>Clear filters</button>
        </div>
      ) : (
        <div className="mp-games-grid" style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 14, marginTop: 18 }}>
          {list.map((g) => <GameTile key={g.slug} game={g} />)}
        </div>
      )}
      <p style={{ color: "var(--text-3, var(--color-muted-2))", fontSize: 13, marginTop: 16 }}>
        Showing {list.length} of {GAMES_PAGE_GAMES.length} games.
      </p>
    </div>
  );
}

export default function GamesPage() {
  return (
    <Suspense>
      <GamesPageInner />
    </Suspense>
  );
}
