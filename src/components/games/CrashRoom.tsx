"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import StakeBar from "@/components/StakeBar";
import {
  BalanceLine,
  ErrorNote,
  ResultBanner,
  fmtAmount,
  fmtMult,
  settleRound,
  useBalance,
  type RoomProps,
} from "./shared";

/**
 * CrashRoom — Aviator Gold, Jet Fly, Car Crash, Balloon Burst.
 * Shared growth curve (src/lib/crash.ts): mult = exp(0.00006 × ms since
 * startsAt), display cap ×50. The client never learns the crash point
 * early: it animates the curve and polls the reveal endpoint, which
 * stays shut until the round finishes. Cash-out settles via
 * /api/games/settle with the roundId; the server re-checks the
 * cash-out multiplier against its stored crash point.
 */

const GROWTH = 0.00006;
const DISPLAY_CAP = 50;

interface CrashRoundInfo {
  roundId: string;
  hash: string;
  clientSeed: string;
  nonce: number;
  startsAt: number;
}

interface Reveal {
  serverSeed: string;
  crashPoint: number;
}

type Phase = "idle" | "countdown" | "flying" | "crashed" | "cashed";

const VEHICLE: Record<string, { label: string; svg: React.ReactNode }> = {
  "aviator-gold": {
    label: "Plane",
    svg: (
      <svg width="34" height="34" viewBox="0 0 24 24" fill="var(--gold, var(--color-gold))" aria-hidden="true">
        <path d="M21.5 15.5v-2l-8-5v-5.5a1.5 1.5 0 0 0-3 0V8.5l-8 5v2l8-2.5v5.5l-2.5 1.5v1.5l3.5-1 3.5 1V18L13 16.5v-5.5l8 2.5z" />
      </svg>
    ),
  },
  "jet-fly": {
    label: "Jet",
    svg: (
      <svg width="34" height="34" viewBox="0 0 24 24" fill="var(--gold, var(--color-gold))" aria-hidden="true">
        <path d="M2 16l20-6-9 10-3.5-3.5L5 19l-2-1 3-3.5L2 16zm9.5-9.5L21 3l-2 8-4-2-3.5-2.5z" />
      </svg>
    ),
  },
  "car-crash": {
    label: "Car",
    svg: (
      <svg width="34" height="34" viewBox="0 0 24 24" fill="var(--gold, var(--color-gold))" aria-hidden="true">
        <path d="M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11v6h-2v-1.5H7V17H5v-6zm2.7-4L7 9h10l-.7-2H7.7zM7.5 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zm9 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z" />
      </svg>
    ),
  },
  "balloon-burst": {
    label: "Balloon",
    svg: (
      <svg width="34" height="34" viewBox="0 0 24 24" fill="var(--gold, var(--color-gold))" aria-hidden="true">
        <path d="M12 2a7 7 0 0 1 7 7c0 4.5-4 8-7 10-3-2-7-5.5-7-10a7 7 0 0 1 7-7zm-2.5 14.5h5l-.7 2h-3.6l-.7-2z" />
      </svg>
    ),
  },
};

function multAt(startsAt: number, now: number): number {
  return Math.min(Math.exp(GROWTH * Math.max(0, now - startsAt)), DISPLAY_CAP);
}

export default function CrashRoom({ game, minStake }: RoomProps) {
  const { balance, applyBalance, signedIn } = useBalance();
  const [stake, setStake] = useState(minStake);
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState<CrashRoundInfo | null>(null);
  const [mult, setMult] = useState(1);
  const [countdown, setCountdown] = useState(0);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<{ payout: number; multiplier: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const rafRef = useRef(0);
  const phaseRef = useRef<Phase>("idle");
  // The animation loop reads phaseRef — sync it after render.
  useEffect(() => { phaseRef.current = phase; });

  const fetchReveal = useCallback(async (roundId: string): Promise<Reveal | null> => {
    try {
      const res = await fetch(`/api/games/crash/reveal?roundId=${encodeURIComponent(roundId)}`);
      if (!res.ok) return null;
      const d = await res.json();
      if (typeof d.serverSeed === "string" && typeof d.crashPoint === "number") {
        const r: Reveal = { serverSeed: d.serverSeed, crashPoint: d.crashPoint };
        setReveal(r);
        return r;
      }
    } catch {
      /* reveal stays shut until the round finishes */
    }
    return null;
  }, []);

  // Countdown ticker.
  useEffect(() => {
    if (phase !== "countdown" || !round) return;
    const t = setInterval(() => {
      const left = round.startsAt - Date.now();
      if (left <= 0) {
        setCountdown(0);
        setPhase("flying");
      } else {
        setCountdown(Math.ceil(left / 1000));
      }
    }, 100);
    return () => clearInterval(t);
  }, [phase, round]);

  // Multiplier animation loop while flying.
  useEffect(() => {
    if (phase !== "flying" || !round) return;
    const tick = () => {
      setMult(multAt(round.startsAt, Date.now()));
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [phase, round]);

  // Poll the reveal endpoint once flying (and after cash-out) — the
  // server only answers once the round is finished.
  useEffect(() => {
    if ((phase !== "flying" && phase !== "cashed") || !round) return;
    let stopped = false;
    const poll = async () => {
      const r = await fetchReveal(round.roundId);
      if (stopped || !r) return;
      const endsAt = round.startsAt + Math.log(Math.max(1, r.crashPoint)) / GROWTH;
      const now = Date.now();
      if (phaseRef.current === "flying") {
        if (now >= endsAt) {
          cancelAnimationFrame(rafRef.current);
          setMult(Math.min(r.crashPoint, DISPLAY_CAP));
          setPhase("crashed");
        } else {
          setTimeout(() => {
            if (phaseRef.current === "flying") {
              cancelAnimationFrame(rafRef.current);
              setMult(Math.min(r.crashPoint, DISPLAY_CAP));
              setPhase("crashed");
            }
          }, Math.max(0, endsAt - now));
        }
      }
    };
    const id = setInterval(poll, 1000);
    void poll();
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [phase, round, fetchReveal]);

  async function startRound() {
    if (busy) return;
    setError(null);
    setVerifyMsg(null);
    setReveal(null);
    setOutcome(null);
    setBusy(true);
    try {
      const res = await fetch("/api/games/crash/round", { method: "POST" });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof d.error === "string" ? d.error : `Round failed (${res.status})`);
      const info: CrashRoundInfo = {
        roundId: d.roundId,
        hash: d.hash,
        clientSeed: d.clientSeed,
        nonce: d.nonce,
        startsAt: d.startsAt,
      };
      setRound(info);
      setMult(1);
      setCountdown(Math.max(0, Math.ceil((info.startsAt - Date.now()) / 1000)));
      setPhase(info.startsAt <= Date.now() ? "flying" : "countdown");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start a round");
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    cancelAnimationFrame(rafRef.current);
    setPhase("idle");
    setRound(null);
    setReveal(null);
    setMult(1);
    setOutcome(null);
    setVerifyMsg(null);
    setError(null);
  }

  async function cashOut() {
    if (phase !== "flying" || !round) return;
    const m = multAt(round.startsAt, Date.now());
    const payout = Math.round(stake * m * 100) / 100;
    setBusy(true);
    try {
      const res = await settleRound(game.slug, "cash", stake, payout, { multiplier: m, cashedOut: true }, round.roundId);
      applyBalance(res.cash, res.coins);
      setOutcome({ payout: res.payout, multiplier: m });
      setPhase("cashed");
    } catch (e) {
      // Most likely the round crashed between click and settle — show the point.
      setError(e instanceof Error ? e.message : "Cash-out failed");
      const r = await fetchReveal(round.roundId);
      if (r) {
        cancelAnimationFrame(rafRef.current);
        setMult(Math.min(r.crashPoint, DISPLAY_CAP));
        setPhase("crashed");
      }
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    if (!reveal || !round) return;
    try {
      const enc = new TextEncoder();
      const key = await crypto.subtle.importKey(
        "raw",
        enc.encode(reveal.serverSeed),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"],
      );
      const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`${round.clientSeed}:${round.nonce}`));
      const hex = [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
      const h = parseInt(hex.substring(0, 13), 16);
      const e = Math.pow(2, 52);
      const point =
        h % 33 === 0 ? 1 : Math.max(1, Math.min(Math.floor((100 * e - h) / (e - h)) / 100, 1_000_000));
      setVerifyMsg(
        Math.abs(point - reveal.crashPoint) < 1e-9
          ? `Verified — recomputed crash point ×${point.toFixed(2)} matches the reveal.`
          : `Mismatch — recomputed ×${point.toFixed(2)} vs revealed ×${reveal.crashPoint.toFixed(2)}.`,
      );
    } catch {
      setVerifyMsg("Verification failed in this browser.");
    }
  }

  const vehicle = VEHICLE[game.slug] ?? VEHICLE["aviator-gold"];
  const flying = phase === "flying";
  const heightPct = Math.min(100, (Math.log(Math.max(1, mult)) / Math.log(DISPLAY_CAP)) * 100);
  const cashoutValue = Math.round(stake * mult * 100) / 100;
  const playLabel =
    phase === "idle" ? "Place bet & start round" : phase === "crashed" || phase === "cashed" ? "New round" : "Round in progress";

  return (
    <div>
      <div
        style={{
          position: "relative",
          height: 220,
          borderRadius: 14,
          overflow: "hidden",
          background: "linear-gradient(180deg, var(--bg-card-2, var(--color-steel-2)) 0%, var(--bg-page, var(--color-navy)) 100%)",
          border: "1px solid var(--border-soft, var(--color-line-soft))",
        }}
      >
        {/* flight path */}
        <div
          style={{
            position: "absolute",
            left: 12,
            right: 12,
            bottom: 12,
            height: 2,
            background: "rgba(242,194,48,.25)",
            borderRadius: 2,
          }}
        />
        <div
          style={{
            position: "absolute",
            left: `${8 + Math.min(84, (flying ? heightPct * 0.84 : 0))}%`,
            bottom: `${10 + heightPct * 0.8}%`,
            transition: "left 120ms linear, bottom 120ms linear",
          }}
          aria-label={vehicle.label}
        >
          {vehicle.svg}
        </div>
        <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", pointerEvents: "none" }}>
          <div style={{ textAlign: "center" }}>
            <div
              style={{
                fontFamily: "var(--font-display)",
                fontSize: "clamp(44px, 12vw, 64px)",
                fontWeight: 800,
                lineHeight: 1,
                color: phase === "crashed" ? "var(--lose, var(--color-lose))" : "var(--gold-2, var(--color-gold-2))",
              }}
            >
              {phase === "crashed"
                ? `Crashed ×${(reveal?.crashPoint ?? mult).toFixed(2)}`
                : phase === "idle"
                  ? "×1.00"
                  : `${fmtMult(mult)}`}
            </div>
            <div style={{ marginTop: 6, fontSize: 13, fontWeight: 700, color: "var(--text-2, var(--color-muted))" }}>
              {phase === "idle" && "Place your bet to start the round"}
              {phase === "countdown" && `Takeoff in ${countdown}s — cash out any time after launch`}
              {phase === "flying" && "Flying — cash out before it crashes"}
              {phase === "crashed" && "Round over — the seed is revealed below"}
              {phase === "cashed" && outcome && `You cashed out at ${fmtMult(outcome.multiplier)}`}
            </div>
          </div>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
        <BalanceLine balance={balance} currency="cash" signedIn={signedIn} />
        {flying && (
          <span style={{ fontSize: 13, fontWeight: 800, color: "var(--gold-2, var(--color-gold-2))" }}>
            Cash out: {fmtAmount(cashoutValue, "cash")}
          </span>
        )}
      </div>

      {flying && (
        <button type="button" className="btn-gold apx-btn-primary" style={{ width: "100%", marginTop: 12, minHeight: 56, fontSize: 17 }} onClick={cashOut} disabled={busy}>
          {busy ? "Cashing out…" : `Cash out ${fmtAmount(cashoutValue, "cash")}`}
        </button>
      )}

      {outcome && phase === "cashed" && (
        <ResultBanner won payout={outcome.payout} multiplier={outcome.multiplier} stake={stake} currency="cash" />
      )}
      {phase === "crashed" && (
        <ResultBanner won={false} payout={0} multiplier={reveal?.crashPoint ?? mult} stake={stake} currency="cash" detail="Round crashed" />
      )}
      <ErrorNote message={error} />

      {/* Provably-fair strip */}
      {round && (
        <div style={{ marginTop: 14, padding: 12, borderRadius: 12, background: "var(--bg-card-2, var(--color-steel-2))", border: "1px solid var(--border-soft, var(--color-line-soft))", fontSize: 12, lineHeight: 1.7 }}>
          <div className="micro-label" style={{ marginBottom: 6 }}>Provably fair</div>
          <div style={{ wordBreak: "break-all", color: "var(--text-2, var(--color-muted))" }}>
            <div>Round hash: <span style={{ color: "var(--text, var(--color-ice))" }}>{round.hash}</span></div>
            <div>Client seed: <span style={{ color: "var(--text, var(--color-ice))" }}>{round.clientSeed}</span></div>
            <div>Nonce: <span style={{ color: "var(--text, var(--color-ice))" }}>{round.nonce}</span></div>
            {reveal && (
              <>
                <div>Server seed: <span style={{ color: "var(--text, var(--color-ice))" }}>{reveal.serverSeed}</span></div>
                <div>Crash point: <span style={{ color: "var(--text, var(--color-ice))" }}>×{reveal.crashPoint.toFixed(2)}</span></div>
              </>
            )}
          </div>
          {reveal && (
            <div style={{ marginTop: 8 }}>
              <button type="button" className="btn-glass apx-btn-secondary" style={{ minHeight: 40, padding: "8px 14px", fontSize: 13 }} onClick={verify}>
                Verify crash point
              </button>
              {verifyMsg && <p style={{ margin: "8px 0 0", color: "var(--text-2, var(--color-muted))" }}>{verifyMsg}</p>}
              <p style={{ margin: "8px 0 0", color: "var(--text-3, var(--color-muted-2))" }}>
                Hint: the point is HMAC-SHA256(serverSeed, clientSeed:nonce); the first 13 hex chars decide it. The hash above committed the seed before takeoff.
              </p>
            </div>
          )}
        </div>
      )}

      <StakeBar
        currency="cash"
        stake={stake}
        onStakeChange={setStake}
        balance={balance?.cash ?? null}
        onPlay={() => {
          if (phase === "crashed" || phase === "cashed") {
            reset();
            void startRound();
          } else if (phase === "idle") {
            void startRound();
          }
        }}
        playing={busy || phase === "countdown" || phase === "flying"}
        label={playLabel}
        minStake={minStake}
        signedIn={signedIn}
      />
    </div>
  );
}
