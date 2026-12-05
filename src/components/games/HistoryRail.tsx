"use client";

import { useEffect, useState } from "react";
import { GAME_MAP, type Currency } from "@/lib/games";
import { fmtAmount } from "./shared";

/**
 * HistoryRail — the last 10 rounds from GET /api/games/history, as
 * vertical `.apx-list-row` rows (game, result, payout) with hairlines.
 * Real data only: an empty list renders "No rounds played yet", never
 * invented wins. Tolerates the contract shape {history:[...]} and the
 * current live shape {wins:[...]} (mapped to rows).
 */

interface HistoryRow {
  id: string;
  game: string;
  currency: Currency;
  stake: number;
  payout: number;
  createdAt: string;
}

export default function HistoryRail() {
  const [rows, setRows] = useState<HistoryRow[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let settled = false;
    // Signed-out history is always empty (the API returns [] with no
    // session), so a slow/hung fetch must never sit on "Loading…"
    // forever: after 8s show the honest empty state. If the real
    // fetch lands later it still overwrites with real rows.
    const timer = setTimeout(() => {
      if (!cancelled && !settled) {
        settled = true;
        setRows([]);
      }
    }, 8000);
    fetch("/api/games/history?limit=10")
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        settled = true;
        if (Array.isArray(d.history)) {
          setRows(
            d.history.map((h: Record<string, unknown>, i: number) => ({
              id: String(h.id ?? i),
              game: String(h.game ?? "?"),
              currency: (h.currency === "coins" ? "coins" : "cash") as Currency,
              stake: Number(h.stake ?? 0),
              payout: Number(h.payout ?? 0),
              createdAt: String(h.createdAt ?? ""),
            })),
          );
        } else if (Array.isArray(d.wins)) {
          // Live shape: wins carry no stake/currency — show payout only.
          setRows(
            d.wins.slice(0, 10).map((w: Record<string, unknown>, i: number) => ({
              id: String(i),
              game: String(w.game ?? "?"),
              currency: "cash" as Currency,
              stake: 0,
              payout: Number(w.amount ?? 0),
              createdAt: "",
            })),
          );
        } else {
          setRows([]);
        }
      })
      .catch(() => {
        if (!cancelled) {
          settled = true;
          setFailed(true);
        }
      });
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  return (
    <div className="card apx-card" style={{ marginTop: 14, padding: "18px 20px 6px" }}>
      <div className="apx-section-head" style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
        <span
          aria-hidden="true"
          style={{ flex: "none", width: 32, height: 32, borderRadius: 8, background: "var(--accent-soft, rgba(242,194,48,.14))", color: "var(--accent-text, var(--accent, #F2C230))", display: "grid", placeItems: "center" }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 8a4 4 0 1 0 4 4 4 4 0 0 0-4-4zm0 6a2 2 0 1 1 2-2 2 2 0 0 1-2 2zm7-11h-2V2h-2v1H9V2H7v1H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm1 15H4V9h16v9z" />
          </svg>
        </span>
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".02em" }}>History — last 10 rounds</h2>
      </div>
      {rows === null && !failed && <p style={{ margin: "8px 0 14px", fontSize: 14, color: "var(--text-2, var(--color-muted))" }}>Loading…</p>}
      {failed && <p style={{ margin: "8px 0 14px", fontSize: 14, color: "var(--text-2, var(--color-muted))" }}>History is unavailable right now.</p>}
      {rows !== null && rows.length === 0 && (
        <p style={{ margin: "8px 0 14px", fontSize: 14, color: "var(--text-2, var(--color-muted))" }}>No rounds played yet.</p>
      )}
      {rows !== null && rows.length > 0 && (
        <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {rows.map((row, i) => {
            const name = GAME_MAP[row.game]?.name ?? row.game;
            const won = row.payout > row.stake;
            return (
              <li
                key={row.id}
                className="apx-list-row"
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 10,
                  fontSize: 14,
                  padding: "12px 0",
                  borderBottom: i === rows.length - 1 ? "none" : "1px solid var(--border-soft, var(--color-line-soft))",
                }}
              >
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: "block", fontWeight: 700 }}>{name}</span>
                  <span style={{ display: "block", fontSize: 12, color: "var(--text-3, var(--color-muted-2))" }}>
                    {row.stake > 0 ? `Stake ${fmtAmount(row.stake, row.currency)}` : "No stake recorded"}
                    {row.createdAt ? ` · ${new Date(row.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}
                  </span>
                </span>
                <span style={{ flex: "none", color: won ? "var(--win, var(--color-win))" : "var(--text, var(--color-ice))", fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
                  {row.payout > 0 ? `+${fmtAmount(row.payout, row.currency)}` : "No win"}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
