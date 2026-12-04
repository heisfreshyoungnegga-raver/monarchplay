"use client";

import { useMemo, useState } from "react";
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

/** Games lobby — one purpose: find a game fast. Search, filters, sort,
 * full 46-game grid, honest empty state. */
export default function GamesPage() {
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
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: "24px 20px 0" }}>
      <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(30px, 5vw, 44px)", textTransform: "uppercase", margin: "0 0 4px" }}>Games</h1>
      <p style={{ margin: "0 0 18px", color: "var(--color-muted)" }}>{GAMES_PAGE_GAMES.length} games — cash in GH₵, coins for play.</p>

      <input className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search games…" aria-label="Search games" />
      <div style={{ display: "flex", gap: 8, overflowX: "auto", padding: "14px 0", scrollbarWidth: "none" }}>
        {FILTERS.map((f) => (
          <button key={f.key} type="button" onClick={() => setFilter(f.key)} aria-pressed={filter === f.key}
            style={{ flex: "none", minHeight: 40, padding: "8px 16px", borderRadius: 999, border: "1px solid var(--color-line-gold)", background: filter === f.key ? "linear-gradient(180deg,#FFD964,#D9A41C)" : "transparent", color: filter === f.key ? "#231600" : "var(--color-ice)", fontWeight: 800, cursor: "pointer" }}>
            {f.label}
          </button>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 14 }}>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--color-muted)" }}>
          Sort
          <select className="field" style={{ width: "auto", padding: "8px 10px", fontSize: 14 }} value={sort} onChange={(e) => setSort(e.target.value as "name" | "max" | "min")}>
            <option value="name">Name A–Z</option>
            <option value="max">Highest max win</option>
            <option value="min">Lowest min stake</option>
          </select>
        </label>
      </div>

      {list.length === 0 ? (
        <div className="card" style={{ padding: 28, textAlign: "center" }}>
          <p style={{ margin: "0 0 14px", fontWeight: 700 }}>No games match that filter.</p>
          <button type="button" className="btn-gold" onClick={() => { setQ(""); setFilter("all"); }}>Clear filters</button>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 14 }}>
          {list.map((g) => <GameTile key={g.slug} game={g} />)}
        </div>
      )}
      <p style={{ color: "var(--color-muted-2)", fontSize: 13, marginTop: 16 }}>Showing {list.length} of {GAMES_PAGE_GAMES.length} games.</p>
    </div>
  );
}
