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
  // Gate is deterministic: the Play button is disabled until auth
  // CONFIRMS a signed-in user. The old `signedIn === false` check
  // left the button enabled with a "Play"/"Start game" label during
  // the /api/auth/me resolution window, so signed-out players saw an
  // enabled Play button on slow (cold) loads.
  const disabled =
    playing || belowMin || insufficient || signedIn !== true || Number.isNaN(stake);
  // Quick-stake chips never offer a preset below the room minimum
  // (Texas Poker Room min is 10, yet 1 and 5 were offered).
  const chips = CHIPS[currency].filter((c) => c >= min);
  const shownChips = chips.length > 0 ? chips : [min];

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
          {balance !== null ? (
            <span style={{ color: "var(--text, var(--color-ice))" }}>{fmtAmount(balance, currency)}</span>
          ) : signedIn === true ? (
            "…"
          ) : (
            /* Signed-out text is the default while auth resolves:
               the old blank placeholder left a bare "Balance:" on
               first paint until /api/auth/me returned. */
            <span>Sign in to see your balance</span>
          )}
        </span>
      </div>
      {/* Stake input with the currency suffix INSIDE the field's right
          edge (absolute, so the typed value never runs under it) —
          the suffix used to sit as a flex sibling, tight against the
          field edge. pointerEvents none so it never blocks the input. */}
      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        <div style={{ position: "relative", flex: 1, minWidth: 0 }}>
          <input
            className="field apx-field"
            style={{ width: "100%", paddingRight: currency === "coins" ? 68 : 58 }}
            type="number"
            inputMode="decimal"
            min={min}
            step={currency === "coins" ? 1 : 0.5}
            value={stake}
            onChange={(e) => setStake(Number(e.target.value))}
            aria-label="Stake"
          />
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              right: 14,
              top: "50%",
              transform: "translateY(-50%)",
              fontWeight: 800,
              color: "var(--text-2, var(--color-muted))",
              whiteSpace: "nowrap",
              letterSpacing: "0.01em",
              pointerEvents: "none",
            }}
          >
            {currency === "coins" ? "coins" : "GH₵"}
          </span>
        </div>
      </div>
      {/* Three equal odds-style quick-stake buttons (never below the room minimum) */}
      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        {shownChips.map((c) => {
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
              <span style={{ fontSize: 15, fontWeight: 800, color: "var(--amber, var(--gold, #F2C230))", fontVariantNumeric: "tabular-nums", letterSpacing: "0.01em" }}>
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
        {playing ? "Playing…" : signedIn !== true ? "Sign in to play" : label}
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
