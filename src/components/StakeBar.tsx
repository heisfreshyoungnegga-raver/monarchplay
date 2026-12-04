"use client";

import type { Currency } from "@/lib/games";
import { fmtAmount } from "./games/shared";

/**
 * StakeBar — Royale Gold look: three equal `.apx-odds-btn` quick-stake
 * buttons (tiny caps label over a larger amber figure) + stake input +
 * primary pill Play button. Pinned as a bottom sheet-style bar by the
 * room that renders it (sticky bottom, above the mobile dock).
 */

const CHIPS: Record<Currency, number[]> = { cash: [1, 5, 10], coins: [5, 10, 25] };

export interface StakeBarProps {
  currency: Currency;
  stake: number;
  onStakeChange: (stake: number) => void;
  balance: number | null;
  onPlay: () => void;
  playing: boolean;
  label?: string;
  minStake?: number;
  signedIn?: boolean | null;
}

export default function StakeBar({
  currency,
  stake,
  onStakeChange,
  balance,
  onPlay,
  playing,
  label = "Play",
  minStake,
  signedIn,
}: StakeBarProps) {
  const min = minStake ?? (currency === "coins" ? 5 : 1);
  const insufficient = balance !== null && stake > balance;
  const belowMin = stake < min;
  const disabled =
    playing || belowMin || insufficient || signedIn === false || Number.isNaN(stake);

  function setStake(next: number) {
    if (currency === "coins") next = Math.max(1, Math.round(next));
    else next = Math.max(0, Math.round(next * 100) / 100);
    onStakeChange(next);
  }

  return (
    <div
      style={{
        position: "sticky",
        bottom: "calc(60px + env(safe-area-inset-bottom))",
        zIndex: 50,
        margin: "18px -16px -16px",
        padding: "12px 16px calc(12px + env(safe-area-inset-bottom))",
        background: "var(--bg-header, var(--color-navy-2))",
        backdropFilter: "blur(12px)",
        borderTop: "1px solid var(--border-soft, var(--color-line-soft))",
        borderRadius: "12px 12px 0 0",
      }}
      className="mp-stakebar"
    >
      <style>{`@media (min-width: 1024px) { .mp-stakebar { bottom: 0 !important; } }`}</style>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
        <span className="micro-label">Your stake</span>
        <span style={{ fontSize: 13, color: "var(--text-2, var(--color-muted))", fontWeight: 700 }}>
          Balance:{" "}
          {balance === null ? (
            "…"
          ) : (
            <span style={{ color: "var(--text, var(--color-ice))" }}>{fmtAmount(balance, currency)}</span>
          )}
        </span>
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        <input
          className="field apx-field"
          style={{ flex: 1, minWidth: 0 }}
          type="number"
          inputMode="decimal"
          min={min}
          step={currency === "coins" ? 1 : 0.5}
          value={stake}
          onChange={(e) => setStake(Number(e.target.value))}
          aria-label="Stake"
        />
        <span style={{ alignSelf: "center", fontWeight: 800, color: "var(--text-2, var(--color-muted))", whiteSpace: "nowrap" }}>
          {currency === "coins" ? "coins" : "GH₵"}
        </span>
      </div>
      {/* Three equal odds-style quick-stake buttons */}
      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        {CHIPS[currency].map((c) => {
          const active = stake === c;
          return (
            <button
              key={c}
              type="button"
              className="apx-odds-btn"
              onClick={() => setStake(c)}
              aria-pressed={active}
              style={{
                flex: 1,
                minHeight: 48,
                borderRadius: 8,
                background: "var(--bg-odds, var(--color-steel-2))",
                border: `1px solid ${active ? "var(--accent, #F2C230)" : "var(--border-soft, var(--color-line-soft))"}`,
                cursor: "pointer",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 1,
                padding: "6px 4px",
              }}
            >
              <span style={{ fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".06em", color: "var(--text-3, var(--color-muted-2))" }}>
                Stake
              </span>
              <span style={{ fontSize: 15, fontWeight: 800, color: "var(--amber, var(--gold, #F2C230))", fontVariantNumeric: "tabular-nums" }}>
                {currency === "coins" ? `${c}` : `GH₵ ${c}`}
              </span>
            </button>
          );
        })}
      </div>
      <button
        type="button"
        className="btn-gold apx-btn-primary"
        style={{ width: "100%", marginTop: 10 }}
        onClick={onPlay}
        disabled={disabled}
      >
        {playing ? "Playing…" : signedIn === false ? "Sign in to play" : label}
      </button>
      {belowMin && (
        <p style={{ margin: "8px 0 0", fontSize: 12, color: "var(--lose, var(--color-lose))", fontWeight: 700 }}>
          Minimum stake is {fmtAmount(min, currency)}.
        </p>
      )}
      {insufficient && !belowMin && (
        <p style={{ margin: "8px 0 0", fontSize: 12, color: "var(--lose, var(--color-lose))", fontWeight: 700 }}>
          Stake is higher than your balance.
        </p>
      )}
    </div>
  );
}
