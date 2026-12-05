"use client";

import { useCallback, useEffect, useState } from "react";
import type { Currency, GameDef } from "@/lib/games";

/**
 * Shared client helpers for the playable game rooms.
 * Money rule: the server is the source of truth — the client only ever
 * renders balances the API returns (never computes its own).
 */

export interface Balance {
  cash: number;
  coins: number;
}

export interface PlayOutcome {
  won: boolean;
  multiplier: number;
  payout: number;
  cash?: number;
  coins?: number;
  result: Record<string, unknown>;
  gameResultId?: string;
}

export interface RoomProps {
  game: GameDef;
  minStake: number;
  rtp: string;
}

export function fmtAmount(n: number, currency: Currency): string {
  if (currency === "coins") return `${Math.round(n)} coins`;
  return `GH₵ ${Number(n).toFixed(2)}`;
}

export function fmtMult(m: number): string {
  return `×${Number(m.toFixed(2))}`;
}

export async function postJson(url: string, body: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(
      typeof data.error === "string"
        ? data.error
        : typeof data.message === "string"
          ? data.message
          : `Request failed (${res.status})`,
    );
  }
  return data;
}

/**
 * Server-drawn play — POST /api/games/play {game, currency, stake,
 * mode:"REAL", bet}. The response is normalized tolerantly: the contract
 * puts game fields under `result`, but a few fields may arrive top-level.
 */
export async function playDraw(
  game: string,
  currency: Currency,
  stake: number,
  bet: Record<string, unknown>,
): Promise<PlayOutcome> {
  const data = await postJson("/api/games/play", { game, currency, stake, mode: "REAL", bet });
  const result: Record<string, unknown> = { ...(asRecord(data.result) ?? {}) };
  // Tolerate game fields returned top-level instead of under `result`.
  for (const k of ["number", "reels", "cards", "dice", "hand", "drawn", "coin", "color"]) {
    if (data[k] !== undefined && result[k] === undefined) result[k] = data[k];
  }
  const payout = Number(data.payout ?? 0);
  const multiplier =
    typeof data.multiplier === "number"
      ? data.multiplier
      : stake > 0
        ? payout / stake
        : 0;
  return {
    won: typeof data.won === "boolean" ? data.won : payout > 0,
    multiplier,
    payout,
    cash: typeof data.cash === "number" ? data.cash : undefined,
    coins: typeof data.coins === "number" ? data.coins : undefined,
    result,
    gameResultId: typeof data.gameResultId === "string" ? data.gameResultId : undefined,
  };
}

/** Settle one finished round — POST /api/games/settle. */
export async function settleRound(
  game: string,
  currency: Currency,
  stake: number,
  payout: number,
  result?: Record<string, unknown>,
  roundId?: string,
): Promise<{ cash?: number; coins?: number; payout: number }> {
  const data = await postJson("/api/games/settle", {
    game,
    currency,
    stake,
    payout,
    ...(result ? { result } : {}),
    ...(roundId ? { roundId } : {}),
  });
  return {
    cash: typeof data.cash === "number" ? data.cash : undefined,
    coins: typeof data.coins === "number" ? data.coins : undefined,
    payout: typeof data.payout === "number" ? data.payout : payout,
  };
}

export function asRecord(v: unknown): Record<string, unknown> | null {
  return v !== null && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;
}

export function asNumber(v: unknown): number | undefined {
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

export function asString(v: unknown): string | undefined {
  return typeof v === "string" ? v : undefined;
}

export function asStringArray(v: unknown): string[] | undefined {
  return Array.isArray(v) && v.every((x) => typeof x === "string") ? (v as string[]) : undefined;
}

export function asNumberArray(v: unknown): number[] | undefined {
  return Array.isArray(v) && v.every((x) => typeof x === "number") ? (v as number[]) : undefined;
}

/** First defined value across a list of candidate keys. */
export function pick(result: Record<string, unknown>, keys: string[]): unknown {
  for (const k of keys) {
    if (result[k] !== undefined && result[k] !== null) return result[k];
  }
  return undefined;
}

/** Live balance from /api/auth/me — the only balance source the rooms use. */
export function useBalance() {
  const [balance, setBalanceState] = useState<Balance | null>(null);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        const user = asRecord(d)?.user;
        if (user) {
          setBalanceState({
            cash: Number(asRecord(user)?.cash ?? 0),
            coins: Number(asRecord(user)?.coins ?? 0),
          });
          setSignedIn(true);
        } else {
          setSignedIn(false);
        }
      })
      .catch(() => {
        if (!cancelled) setSignedIn(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const apply = useCallback((cash?: number, coins?: number) => {
    setBalanceState((prev) =>
      prev ? { cash: cash ?? prev.cash, coins: coins ?? prev.coins } : prev,
    );
  }, []);
  // A deposit made through the header modal (DepositModal) must refresh
  // every balance on screen without a reload — same pattern as the
  // "monarchplay:signed-out" event the Shell listens for.
  const refetch = useCallback(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        const user = asRecord(d)?.user;
        if (user) {
          setBalanceState({
            cash: Number(asRecord(user)?.cash ?? 0),
            coins: Number(asRecord(user)?.coins ?? 0),
          });
          setSignedIn(true);
        }
      })
      .catch(() => undefined);
  }, []);
  useEffect(() => {
    window.addEventListener("monarchplay:deposited", refetch);
    return () => window.removeEventListener("monarchplay:deposited", refetch);
  }, [refetch]);
  return { balance, applyBalance: apply, signedIn };
}

/** One-line balance readout. Renders only what the API returned.
 * Signed out: a clean "Sign in…" line, never a hanging "…". The
 * signed-out text is also the DEFAULT while auth is still
 * resolving (signedIn null): the old blank placeholder left a bare
 * "Balance:" on first paint, with the text popping in only after
 * /api/auth/me returned. Signed-out is the overwhelmingly common
 * first-paint case, and a signed-in user's balance flips in the
 * moment auth resolves — so the line reads in full from the first
 * frame either way. The "…" appears only once auth has CONFIRMED
 * a signed-in user and the balance is still loading, where it is
 * a genuine loading state. */
export function BalanceLine({ balance, currency, signedIn }: { balance: Balance | null; currency: Currency; signedIn?: boolean | null }) {
  return (
    <div style={{ fontSize: 13, color: "var(--text-2, var(--color-muted))", fontWeight: 700 }}>
      Balance:{" "}
      {balance !== null ? (
        <span style={{ color: "var(--text, var(--color-ice))" }}>
          {fmtAmount(currency === "coins" ? balance.coins : balance.cash, currency)}
        </span>
      ) : signedIn === true ? (
        "…"
      ) : (
        <span>Sign in to see your balance</span>
      )}
    </div>
  );
}

/** Win / loss banner shown after a round settles. */
export function ResultBanner({
  won,
  multiplier,
  payout,
  stake,
  currency,
  detail,
}: {
  won: boolean;
  multiplier: number;
  payout: number;
  stake: number;
  currency: Currency;
  detail?: string;
}) {
  // A ×1 round with a payout returns the stake — a push, not a loss.
  const push = !won && multiplier === 1 && payout > 0;
  const color = won ? "var(--win, var(--color-win))" : push ? "var(--gold-2, var(--color-gold-2))" : "var(--lose, var(--color-lose))";
  return (
    <div
      role="status"
      style={{
        marginTop: 12,
        padding: "12px 14px",
        borderRadius: 12,
        border: `1px solid ${color}`,
        background: won ? "rgba(62,217,126,.08)" : push ? "rgba(242,194,48,.08)" : "rgba(255,138,128,.07)",
        textAlign: "center",
      }}
    >
      <div style={{ fontFamily: "var(--font-display)", fontSize: 20, fontWeight: 800, color, textTransform: "uppercase" }}>
        {won ? `You won ${fmtAmount(payout, currency)}` : push ? "Stake returned" : "No win this round"}
      </div>
      <div style={{ fontSize: 13, color: "var(--text-2, var(--color-muted))", marginTop: 4 }}>
        Stake {fmtAmount(stake, currency)} · {fmtMult(multiplier)}
        {detail ? ` · ${detail}` : ""}
      </div>
    </div>
  );
}

export function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" style={{ margin: "10px 0 0", fontSize: 13, color: "var(--lose, var(--color-lose))", fontWeight: 700 }}>
      {message}
    </p>
  );
}

export const BTN = {
  choice: (active: boolean): React.CSSProperties => ({
    flex: "1 1 0",
    minHeight: 48,
    padding: "10px 8px",
    borderRadius: 12,
    border: `1px solid ${active ? "var(--accent, #F2C230)" : "var(--border-soft, var(--color-line-soft))"}`,
    background: active ? "var(--accent-soft, rgba(242,194,48,.18))" : "var(--bg-odds, rgba(255,246,216,.04))",
    color: active ? "var(--accent-text, var(--accent, #F2C230))" : "var(--text, var(--color-ice))",
    fontWeight: 800,
    fontSize: 14,
    cursor: "pointer",
  }),
};
