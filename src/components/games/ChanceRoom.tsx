"use client";

import { useCallback, useEffect, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from "react";
import StakeBar from "@/components/StakeBar";
import {
  BalanceLine,
  BTN,
  ErrorNote,
  ResultBanner,
  asNumber,
  asNumberArray,
  asString,
  asStringArray,
  fmtAmount,
  fmtMult,
  pick,
  playDraw,
  useBalance,
  type PlayOutcome,
  type RoomProps,
} from "./shared";

/**
 * ChanceRoom — the generic renderer for all server-drawn (drawPlay)
 * games: every outcome comes from POST /api/games/play, the client
 * only animates to the returned result and renders the new balance
 * the API returns. Bet controls set the `bet` object; the StakeBar
 * Play button (or a stage's own button) executes the draw.
 *
 * Games covered: coin-flip, rock-paper-scissors, red-or-black, hi-lo,
 * pick-a-box, war, dice-roll, lucky-wheel, mini-roulette,
 * royale-roulette, baccarat, three-card-poker, sic-bo, blackjack-vip,
 * texas-poker-room, spin-da-bottle, golden-reels, penalty-shoot-out,
 * mines, plinko, limbo, tower-climb, golden-catch, gold-rush-derby,
 * jacks-or-better, scratch-card, keno.
 */

export interface StageProps {
  bet: Record<string, unknown>;
  setBet: (patch: Record<string, unknown>) => void;
  outcome: PlayOutcome | null;
  playing: boolean;
  play: (override?: Record<string, unknown>) => Promise<void>;
  stake: number;
  animKey: number;
  registerPlay: (fn: (() => Promise<void>) | null) => void;
  setPlayLabel: (label: string) => void;
}

const STAGES: Record<string, ComponentType<StageProps>> = {};

function defaultBet(slug: string): Record<string, unknown> {
  switch (slug) {
    case "coin-flip":
      return { pick: "heads" };
    case "rock-paper-scissors":
      return { throw: "rock" };
    case "red-or-black":
      return { color: "red" };
    case "hi-lo":
      return { guess: "higher" };
    case "pick-a-box":
      return { box: 0 };
    case "mini-roulette":
    case "royale-roulette":
      return { betKind: "red" };
    case "baccarat":
      return { side: "player" };
    case "three-card-poker":
      return { bet: "pair-plus" };
    case "sic-bo":
      return { bet: "big" };
    case "limbo":
      return { target: 2 };
    case "tower-climb":
      return { step: 3 };
    case "gold-rush-derby":
      return { horse: 0 };
    case "penalty-shoot-out":
      return { shots: [2, 2, 2, 2, 2] };
    case "mines":
      return { cells: 25, mines: 3 };
    default:
      return {};
  }
}

export default function ChanceRoom({ game, minStake }: RoomProps) {
  const { balance, applyBalance, signedIn } = useBalance();
  const [stake, setStake] = useState(minStake);
  const [bet, setBetState] = useState<Record<string, unknown>>(() => defaultBet(game.slug));
  const [outcome, setOutcome] = useState<PlayOutcome | null>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [animKey, setAnimKey] = useState(0);
  const [playLabel, setPlayLabel] = useState("Play");
  const customPlayRef = useRef<(() => Promise<void>) | null>(null);
  const playingRef = useRef(false);

  // Fresh game: reset the room when the slug changes. State is reset
  // during render (the React-endorsed reset pattern); only the ref
  // clears in an effect, which holds no setState.
  const [prevSlug, setPrevSlug] = useState(game.slug);
  if (prevSlug !== game.slug) {
    setPrevSlug(game.slug);
    setPlayLabel("Play");
    setOutcome(null);
    setError(null);
    setBetState(defaultBet(game.slug));
  }
  useEffect(() => { customPlayRef.current = null; }, [game.slug]);

  const setBet = useCallback((patch: Record<string, unknown>) => {
    setBetState((p) => ({ ...p, ...patch }));
  }, []);

  const registerPlay = useCallback((fn: (() => Promise<void>) | null) => {
    customPlayRef.current = fn;
  }, []);

  async function play(override?: Record<string, unknown>) {
    if (playingRef.current) return;
    playingRef.current = true;
    setPlaying(true);
    setError(null);
    try {
      const o = await playDraw(game.slug, game.currency, stake, override ?? bet);
      setOutcome(o);
      applyBalance(o.cash, o.coins);
      setAnimKey((k) => k + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Play failed");
    } finally {
      playingRef.current = false;
      setPlaying(false);
    }
  }

  function handlePlay() {
    if (customPlayRef.current) void customPlayRef.current();
    else void play();
  }

  const Stage = STAGES[game.slug] ?? GenericStage;
  // A ×1 round with a payout returns the stake — a push, not a loss.
  const isPush = outcome !== null && !outcome.won && outcome.multiplier === 1 && outcome.payout > 0;
  const stageProps: StageProps = {
    bet,
    setBet,
    outcome,
    playing,
    play,
    stake,
    animKey,
    registerPlay,
    setPlayLabel,
  };

  return (
    <div>
      <style>{`
        @keyframes mp-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes mp-flip { 0% { transform: rotateY(0); } 50% { transform: rotateY(540deg) scale(1.15); } 100% { transform: rotateY(1080deg); } }
        @keyframes mp-pop { 0% { transform: scale(.6); opacity: 0; } 60% { transform: scale(1.12); opacity: 1; } 100% { transform: scale(1); } }
        @keyframes mp-drop { 0% { transform: translateY(-8px); opacity: 0; } 100% { transform: translateY(0); opacity: 1; } }
      `}</style>
      <div
        style={{
          minHeight: 240,
          borderRadius: 14,
          border: "1px solid var(--border-soft, var(--color-line-soft))",
          background: "linear-gradient(180deg, var(--bg-odds, rgba(255,246,216,.04)), var(--bg-card-2, rgba(255,246,216,.01)))",
          padding: 16,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <BalanceLine balance={balance} currency={game.currency} signedIn={signedIn} />
          {outcome && (
            <span style={{ fontSize: 13, fontWeight: 800, color: outcome.won ? "var(--win, var(--color-win))" : isPush ? "var(--gold-2, var(--color-gold-2))" : "var(--lose, var(--color-lose))" }}>
              Last: {outcome.won ? `+${fmtAmount(outcome.payout, game.currency)}` : isPush ? "push · stake back" : "lost"} · {fmtMult(outcome.multiplier)}
            </span>
          )}
        </div>
        <div style={{ marginTop: 14 }}>
          <Stage {...stageProps} />
        </div>
      </div>

      {outcome && (
        <ResultBanner
          won={outcome.won}
          multiplier={outcome.multiplier}
          payout={outcome.payout}
          stake={stake}
          currency={game.currency}
        />
      )}
      <ErrorNote message={error} />

      <StakeBar
        currency={game.currency}
        stake={stake}
        onStakeChange={setStake}
        balance={balance === null ? null : game.currency === "coins" ? balance.coins : balance.cash}
        onPlay={handlePlay}
        playing={playing}
        label={playLabel}
        minStake={minStake}
        signedIn={signedIn}
      />
    </div>
  );
}

/* ---------------- shared stage bits ---------------- */

function ChoiceRow({
  options,
  value,
  onPick,
  disabled,
}: {
  options: { value: string | number; label: string }[];
  value: string | number | undefined;
  onPick: (v: string | number) => void;
  disabled?: boolean;
}) {
  return (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" style={BTN.choice(value === o.value)} onClick={() => onPick(o.value)} disabled={disabled}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

const SUIT_GLYPH: Record<string, string> = { H: "♥", D: "♦", C: "♣", S: "♠", h: "♥", d: "♦", c: "♣", s: "♠" };

/** Card labels arrive as "AH" / "10S" strings or {rank, suit} objects. */
export function cardLabel(c: unknown): string {
  if (typeof c === "string") {
    const suit = c.slice(-1);
    const rank = c.slice(0, -1);
    return `${rank}${SUIT_GLYPH[suit] ?? suit}`;
  }
  if (c !== null && typeof c === "object") {
    const o = c as Record<string, unknown>;
    const rank = typeof o.rank === "string" ? o.rank : String(o.rank ?? "?");
    const suit = typeof o.suit === "string" ? (SUIT_GLYPH[o.suit] ?? o.suit) : "";
    return `${rank}${suit}`;
  }
  return "?";
}

function PlayingCard({ label, small }: { label: string; small?: boolean }) {
  const red = label.includes("♥") || label.includes("♦");
  return (
    <div
      style={{
        width: small ? 44 : 56,
        height: small ? 62 : 78,
        borderRadius: 8,
        background: "var(--bg-card, var(--color-steel))",
        color: red ? "var(--live, var(--color-live))" : "var(--text, var(--color-ice))",
        display: "grid",
        placeItems: "center",
        fontWeight: 800,
        fontSize: small ? 15 : 18,
        border: "1px solid var(--border, var(--color-line-gold))",
        boxShadow: "0 4px 12px rgba(0,0,0,.35)",
        animation: "mp-pop 300ms ease",
      }}
    >
      {label}
    </div>
  );
}

function Die({ value }: { value: ReactNode }) {
  return (
    <div
      style={{
        width: 52,
        height: 52,
        borderRadius: 10,
        background: "var(--bg-card, var(--color-steel))",
        color: "var(--text, var(--color-ice))",
        display: "grid",
        placeItems: "center",
        fontSize: 24,
        fontWeight: 800,
        border: "1px solid var(--border, var(--color-line-gold))",
        animation: "mp-pop 300ms ease",
      }}
    >
      {value}
    </div>
  );
}

function StageHint({ children }: { children: React.ReactNode }) {
  return <p style={{ margin: "0 0 10px", fontSize: 13, color: "var(--text-2, var(--color-muted))" }}>{children}</p>;
}

/** True for 900ms after a new outcome lands — stages animate, then reveal. */
function useRevealDelay(animKey: number, outcome: PlayOutcome | null, ms = 900): boolean {
  const [revealed, setRevealed] = useState(false);
  const [prevOutcome, setPrevOutcome] = useState(outcome);
  if (prevOutcome !== outcome) {
    setPrevOutcome(outcome);
    setRevealed(false);
  }
  useEffect(() => {
    if (!outcome) return;
    const t = setTimeout(() => setRevealed(true), ms);
    return () => clearTimeout(t);
  }, [outcome, animKey, ms]);
  return revealed;
}

/** Cycles through values while `active`, then the caller shows `final`. */
function CyclingText({ values, active, final }: { values: (string | number)[]; active: boolean; final: string | number }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setI((x) => (x + 1) % values.length), 90);
    return () => clearInterval(id);
  }, [active, values]);
  return <>{active ? values[i] : final}</>;
}

const sectionLabel: CSSProperties = { fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".08em", color: "var(--text-3, var(--color-muted-2))", margin: "14px 0 8px" };

/** Fallback stage for any drawPlay game without a dedicated renderer. */
function GenericStage({ outcome, playing }: StageProps) {
  const r = outcome?.result ?? {};
  return (
    <div style={{ textAlign: "center", padding: "24px 0" }}>
      <StageHint>Press Play — the server draws the result.</StageHint>
      {playing && <div style={{ fontSize: 15, fontWeight: 700, color: "var(--text-2, var(--color-muted))" }}>Drawing…</div>}
      {outcome && (
        <div style={{ marginTop: 8, fontSize: 15 }}>
          {Object.entries(r).slice(0, 4).map(([k, v]) => (
            <div key={k} style={{ color: "var(--text-2, var(--color-muted))" }}>
              {k}: <span style={{ color: "var(--text, var(--color-ice))", fontWeight: 700 }}>{String(v)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
STAGES["__generic__"] = GenericStage;

/* ---------------- coin-flip ---------------- */

function CoinFlipStage({ bet, setBet, outcome, playing, animKey }: StageProps) {
  const r = outcome?.result ?? {};
  const coin = asString(pick(r, ["coin", "result", "side"])) ?? "";
  const revealed = useRevealDelay(animKey, outcome);
  const pickVal = asString(bet.pick) ?? "heads";
  return (
    <div>
      <StageHint>Pick a side, then press Play.</StageHint>
      <ChoiceRow
        options={[
          { value: "heads", label: "Heads" },
          { value: "tails", label: "Tails" },
        ]}
        value={pickVal}
        onPick={(v) => setBet({ pick: v })}
        disabled={playing}
      />
      <div style={{ display: "grid", placeItems: "center", marginTop: 22, minHeight: 110 }}>
        {outcome && !revealed ? (
          <div
            style={{
              width: 96,
              height: 96,
              borderRadius: "50%",
              background: "radial-gradient(circle at 35% 35%, var(--gold-2, var(--color-gold-2)), var(--gold-3, var(--color-gold-3)))",
              /* Coin face is gold in both themes, so its engraving stays dark. */
              color: "#231600",
              display: "grid",
              placeItems: "center",
              fontFamily: "var(--font-display)",
              fontWeight: 800,
              fontSize: 18,
              animation: "mp-flip 900ms ease",
            }}
          >
            GH₵
          </div>
        ) : outcome && coin ? (
          <div style={{ textAlign: "center", animation: "mp-pop 300ms ease" }}>
            <div
              style={{
                width: 96,
                height: 96,
                borderRadius: "50%",
                background: "radial-gradient(circle at 35% 35%, var(--gold-2, var(--color-gold-2)), var(--gold-3, var(--color-gold-3)))",
                /* Coin face is gold in both themes, so its engraving stays dark. */
                color: "#231600",
                display: "grid",
                placeItems: "center",
                fontFamily: "var(--font-display)",
                fontWeight: 800,
                fontSize: 18,
                textTransform: "uppercase",
              }}
            >
              {coin}
            </div>
            <div style={{ marginTop: 8, fontSize: 13, color: "var(--text-2, var(--color-muted))" }}>
              You picked {pickVal} — {outcome.won ? "match" : "no match"}
            </div>
          </div>
        ) : (
          <div style={{ color: "var(--text-3, var(--color-muted-2))", fontSize: 14 }}>The coin is waiting…</div>
        )}
      </div>
    </div>
  );
}
STAGES["coin-flip"] = CoinFlipStage;

/* ---------------- rock-paper-scissors ---------------- */

const RPS_LABEL: Record<string, string> = { rock: "Rock", paper: "Paper", scissors: "Scissors" };
const RPS_GLYPH: Record<string, string> = { rock: "✊", paper: "✋", scissors: "✌" };

function RpsStage({ bet, setBet, outcome, playing, animKey }: StageProps) {
  const r = outcome?.result ?? {};
  const house = asString(pick(r, ["house", "houseThrow", "dealerThrow", "result"])) ?? "";
  const mine = asString(bet.throw) ?? "rock";
  const revealed = useRevealDelay(animKey, outcome);
  return (
    <div>
      <StageHint>Choose your throw, then press Play.</StageHint>
      <ChoiceRow
        options={[
          { value: "rock", label: "✊ Rock" },
          { value: "paper", label: "✋ Paper" },
          { value: "scissors", label: "✌ Scissors" },
        ]}
        value={mine}
        onPick={(v) => setBet({ throw: v })}
        disabled={playing}
      />
      <div style={{ display: "flex", justifyContent: "center", gap: 24, marginTop: 22, minHeight: 90, alignItems: "center" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 44 }}>{RPS_GLYPH[mine] ?? "✊"}</div>
          <div style={sectionLabel}>You</div>
        </div>
        <div style={{ fontSize: 20, fontWeight: 800, color: "var(--text-2, var(--color-muted))" }}>VS</div>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 44 }}>
            {outcome && !revealed ? (
              <span style={{ display: "inline-block", animation: "mp-spin 900ms linear" }}>✊</span>
            ) : outcome && house ? (
              RPS_GLYPH[house] ?? "?"
            ) : (
              "?"
            )}
          </div>
          <div style={sectionLabel}>House</div>
        </div>
      </div>
      {outcome && revealed && house && (
        <p style={{ textAlign: "center", color: "var(--text-2, var(--color-muted))", fontSize: 13, margin: "4px 0 0" }}>
          House threw {RPS_LABEL[house] ?? house}
        </p>
      )}
    </div>
  );
}
STAGES["rock-paper-scissors"] = RpsStage;

/* ---------------- red-or-black ---------------- */

function RedBlackStage({ bet, setBet, outcome, playing, animKey }: StageProps) {
  const r = outcome?.result ?? {};
  const color = asString(pick(r, ["drawnColor", "color"])) ?? "";
  const card = pick(r, ["card", "drawnCard"]);
  const revealed = useRevealDelay(animKey, outcome);
  const colorVal = asString(bet.color) ?? "red";
  return (
    <div>
      <StageHint>Pick a colour — the server draws one card.</StageHint>
      <ChoiceRow
        options={[
          { value: "red", label: "♦ Red" },
          { value: "black", label: "♠ Black" },
        ]}
        value={colorVal}
        onPick={(v) => setBet({ color: v })}
        disabled={playing}
      />
      <div style={{ display: "grid", placeItems: "center", marginTop: 22, minHeight: 110 }}>
        {outcome && !revealed ? (
          <div style={{ animation: "mp-flip 900ms ease" }}>
            <PlayingCard label="?" />
          </div>
        ) : outcome && (color || card) ? (
          <div style={{ textAlign: "center", animation: "mp-pop 300ms ease" }}>
            {card !== undefined ? <PlayingCard label={cardLabel(card)} /> : null}
            <div style={{ marginTop: 8, fontSize: 14, fontWeight: 800, color: color === "red" ? "var(--live, var(--color-live))" : "var(--text, var(--color-ice))" }}>
              {color ? color.toUpperCase() : ""}
            </div>
          </div>
        ) : (
          <div style={{ color: "var(--text-3, var(--color-muted-2))", fontSize: 14 }}>No card drawn yet</div>
        )}
      </div>
    </div>
  );
}
STAGES["red-or-black"] = RedBlackStage;

/* ---------------- hi-lo ---------------- */

function HiLoStage({ bet, setBet, outcome, playing, animKey }: StageProps) {
  const r = outcome?.result ?? {};
  const prev = pick(r, ["firstCard", "previousCard", "currentCard", "baseCard"]);
  const card = pick(r, ["secondCard", "card", "nextCard", "drawnCard"]);
  const revealed = useRevealDelay(animKey, outcome);
  const guess = asString(bet.guess) ?? "higher";
  return (
    <div>
      <StageHint>Guess whether the next card is higher or lower.</StageHint>
      <ChoiceRow
        options={[
          { value: "higher", label: "▲ Higher" },
          { value: "lower", label: "▼ Lower" },
        ]}
        value={guess}
        onPick={(v) => setBet({ guess: v })}
        disabled={playing}
      />
      <div style={{ display: "flex", justifyContent: "center", gap: 16, marginTop: 22, alignItems: "center", minHeight: 110 }}>
        {prev !== undefined && <PlayingCard label={cardLabel(prev)} small />}
        <div style={{ fontSize: 22, fontWeight: 800, color: "var(--text-2, var(--color-muted))" }}>→</div>
        {outcome && !revealed ? (
          <div style={{ animation: "mp-flip 900ms ease" }}>
            <PlayingCard label="?" />
          </div>
        ) : outcome && card !== undefined ? (
          <PlayingCard label={cardLabel(card)} />
        ) : (
          <PlayingCard label="?" />
        )}
      </div>
      {outcome && revealed && card !== undefined && (
        <p style={{ textAlign: "center", color: "var(--text-2, var(--color-muted))", fontSize: 13 }}>
          Next card: {cardLabel(card)} — you guessed {guess}
        </p>
      )}
    </div>
  );
}
STAGES["hi-lo"] = HiLoStage;

/* ---------------- pick-a-box ---------------- */

function PickABoxStage({ bet, setBet, outcome, playing, animKey }: StageProps) {
  const r = outcome?.result ?? {};
  const found = outcome?.won ?? false;
  const goldBox = asNumber(pick(r, ["goldBox"]));
  const revealed = useRevealDelay(animKey, outcome);
  const box = asNumber(bet.box) ?? 0;
  return (
    <div>
      <StageHint>Pick a box — find the gold to climb the chain.</StageHint>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 8 }}>
        {[0, 1, 2, 3, 4].map((i) => {
          const isPicked = box === i;
          const show = outcome && revealed;
          const isGold = show && goldBox === i;
          return (
            <button
              key={i}
              type="button"
              onClick={() => setBet({ box: i })}
              disabled={playing}
              style={{
                minHeight: 72,
                borderRadius: 12,
                border: `1px solid ${isPicked ? "var(--gold, var(--color-gold))" : "var(--border-soft, var(--color-line-soft))"}`,
                background: show
                  ? isGold
                    ? "rgba(242,194,48,.25)"
                    : "var(--bg-card-2, rgba(255,246,216,.03))"
                  : isPicked
                    ? "rgba(242,194,48,.14)"
                    : "var(--bg-odds, rgba(255,246,216,.04))",
                color: "var(--text, var(--color-ice))",
                fontSize: 26,
                cursor: "pointer",
              }}
              aria-label={`Box ${i + 1}`}
            >
              {show ? (isGold ? "★" : "·") : "▣"}
            </button>
          );
        })}
      </div>
      {outcome && revealed && (
        <p style={{ textAlign: "center", color: "var(--text-2, var(--color-muted))", fontSize: 13, marginTop: 10 }}>
          Box {box + 1}: {found ? "gold found" : "empty"}
        </p>
      )}
    </div>
  );
}
STAGES["pick-a-box"] = PickABoxStage;

/* ---------------- war ---------------- */

function WarStage({ outcome, animKey }: StageProps) {
  const r = outcome?.result ?? {};
  const player = pick(r, ["playerCard", "player", "yourCard"]);
  const dealer = pick(r, ["dealerCard", "dealer", "houseCard"]);
  const revealed = useRevealDelay(animKey, outcome);
  return (
    <div>
      <StageHint>Higher card wins — press Play to deal.</StageHint>
      <div style={{ display: "flex", justifyContent: "center", gap: 24, marginTop: 8, alignItems: "center", minHeight: 110 }}>
        <div style={{ textAlign: "center" }}>
          {outcome && !revealed ? (
            <div style={{ animation: "mp-flip 900ms ease" }}>
              <PlayingCard label="?" />
            </div>
          ) : outcome && player !== undefined ? (
            <PlayingCard label={cardLabel(player)} />
          ) : (
            <PlayingCard label="?" />
          )}
          <div style={sectionLabel}>You</div>
        </div>
        <div style={{ fontSize: 20, fontWeight: 800, color: "var(--text-2, var(--color-muted))" }}>VS</div>
        <div style={{ textAlign: "center" }}>
          {outcome && !revealed ? (
            <div style={{ animation: "mp-flip 900ms ease" }}>
              <PlayingCard label="?" />
            </div>
          ) : outcome && dealer !== undefined ? (
            <PlayingCard label={cardLabel(dealer)} />
          ) : (
            <PlayingCard label="?" />
          )}
          <div style={sectionLabel}>House</div>
        </div>
      </div>
    </div>
  );
}
STAGES["war"] = WarStage;

/* ---------------- dice-roll ---------------- */

const DICE_CYCLE = [1, 2, 3, 4, 5, 6];

function DiceStage({ outcome, playing, animKey }: StageProps) {
  const r = outcome?.result ?? {};
  const dice = asNumberArray(pick(r, ["dice", "rolls", "values"])) ?? null;
  const total = asNumber(pick(r, ["total", "sum"])) ?? (dice ? dice[0] + dice[1] : undefined);
  const revealed = useRevealDelay(animKey, outcome);
  const rolling = (playing || (outcome && !revealed)) && !revealed;
  return (
    <div>
      <StageHint>Exactly 7 pays ×5 — press Play to roll.</StageHint>
      <div style={{ display: "flex", justifyContent: "center", gap: 14, marginTop: 16, minHeight: 60 }}>
        {rolling ? (
          <>
            <Die value={<CyclingText values={DICE_CYCLE} active final={dice?.[0] ?? 1} />} />
            <Die value={<CyclingText values={DICE_CYCLE} active final={dice?.[1] ?? 1} />} />
          </>
        ) : outcome && dice ? (
          <>
            <Die value={dice[0]} />
            <Die value={dice[1]} />
          </>
        ) : (
          <>
            <Die value="?" />
            <Die value="?" />
          </>
        )}
      </div>
      {outcome && revealed && total !== undefined && (
        <p style={{ textAlign: "center", fontSize: 15, fontWeight: 800, marginTop: 12 }}>
          Total {total} {total === 7 ? "— exactly 7!" : ""}
        </p>
      )}
    </div>
  );
}
STAGES["dice-roll"] = DiceStage;

/* ---------------- lucky-wheel ---------------- */

const WHEEL_SEGMENTS = ["×0", "×1", "×2", "×0.5", "×4", "×1", "×2", "×0"];

function WheelStage({ outcome, playing, animKey }: StageProps) {
  const r = outcome?.result ?? {};
  const segment = asNumber(pick(r, ["segment", "segmentIndex", "index"])) ?? asString(pick(r, ["segment", "prize"])) ?? null;
  const revealed = useRevealDelay(animKey, outcome);
  const segIdx = typeof segment === "number" ? segment : WHEEL_SEGMENTS.findIndex((s) => s === String(segment));
  const angle = revealed && segIdx >= 0 ? 360 * 5 + 360 - segIdx * 45 - 22.5 : playing || (outcome && !revealed) ? 360 * 5 : 0;
  return (
    <div>
      <StageHint>Top prize ×4 — press Play to spin.</StageHint>
      <div style={{ display: "grid", placeItems: "center", marginTop: 8 }}>
        <div
          style={{
            width: 180,
            height: 180,
            borderRadius: "50%",
            border: "3px solid var(--gold, var(--color-gold))",
            background:
              "conic-gradient(var(--gold, var(--color-gold)) 0 45deg, var(--bg-card-2, var(--color-steel-2)) 45deg 90deg, var(--accent, var(--color-sapphire)) 90deg 135deg, var(--bg-card-2, var(--color-steel-2)) 135deg 180deg, var(--gold, var(--color-gold)) 180deg 225deg, var(--bg-card-2, var(--color-steel-2)) 225deg 270deg, var(--accent, var(--color-sapphire)) 270deg 315deg, var(--bg-card-2, var(--color-steel-2)) 315deg 360deg)",
            transform: `rotate(${angle}deg)`,
            transition: "transform 1.1s cubic-bezier(.2,.7,.3,1)",
            display: "grid",
            placeItems: "center",
          }}
        >
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: "50%",
              background: "var(--bg-page, var(--color-navy))",
              color: "var(--gold-2, var(--color-gold-2))",
              display: "grid",
              placeItems: "center",
              fontFamily: "var(--font-display)",
              fontWeight: 800,
              fontSize: 15,
              transform: `rotate(${-angle}deg)`,
              transition: "transform 1.1s cubic-bezier(.2,.7,.3,1)",
              textAlign: "center",
            }}
          >
            {outcome && revealed ? (typeof segment === "number" ? WHEEL_SEGMENTS[segIdx] ?? fmtMult(outcome.multiplier) : String(segment)) : playing || (outcome && !revealed) ? "…" : "SPIN"}
          </div>
        </div>
        <div style={{ marginTop: -190, fontSize: 22, color: "var(--gold, var(--color-gold))", zIndex: 1 }}>▼</div>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, justifyContent: "center", marginTop: 14 }}>
        {WHEEL_SEGMENTS.map((s, i) => (
          <span
            key={i}
            style={{
              padding: "4px 8px",
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 800,
              background: outcome && revealed && i === segIdx ? "rgba(242,194,48,.25)" : "var(--bg-odds, rgba(255,246,216,.05))",
              border: `1px solid ${outcome && revealed && i === segIdx ? "var(--gold, var(--color-gold))" : "var(--border-soft, var(--color-line-soft))"}`,
            }}
          >
            {s}
          </span>
        ))}
      </div>
    </div>
  );
}
STAGES["lucky-wheel"] = WheelStage;

/* ---------------- mini-roulette / royale-roulette ---------------- */

const ROULETTE_NUMBERS = Array.from({ length: 37 }, (_, i) => i);
const RED_NUMS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

/* True European wheel order — the real order of pockets around a
   European wheel, so the wheel reads as genuine roulette (not a
   0–36 ring in numeric order). Both variants use the full 0–36
   set: drawRouletteBet in lib/play.ts draws 0–36 for mini and
   royale alike (the lobby's "0–12" was the first row of the pick
   grid, not the wheel's number set). */
const EUROPEAN_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const POCKET_STEP = 360 / EUROPEAN_ORDER.length;

function polar(cx: number, cy: number, r: number, deg: number): [number, number] {
  const rad = (deg * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

/** Annular sector (one pocket) from angle a0 to a1, outer radius
 * rOuter, inner radius rInner. */
function wedgePath(cx: number, cy: number, rOuter: number, rInner: number, a0: number, a1: number): string {
  const [x0, y0] = polar(cx, cy, rOuter, a0);
  const [x1, y1] = polar(cx, cy, rOuter, a1);
  const [x2, y2] = polar(cx, cy, rInner, a1);
  const [x3, y3] = polar(cx, cy, rInner, a0);
  const f = (v: number) => v.toFixed(2);
  return `M ${f(x0)} ${f(y0)} A ${rOuter} ${rOuter} 0 0 1 ${f(x1)} ${f(y1)} L ${f(x2)} ${f(y2)} A ${rInner} ${rInner} 0 0 0 ${f(x3)} ${f(y3)} Z`;
}

/** Start angle (degrees, 0 = east, -90 = top) of a pocket. */
function pocketAngle(n: number): number {
  return (EUROPEAN_ORDER.indexOf(n) / EUROPEAN_ORDER.length) * 360 - 90;
}

/** White ball with a soft shadow, resting on the ball track at (x, y). */
function RouletteBall({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <circle cx={x + 1.5} cy={y + 2} r="6.5" fill="#000000" opacity="0.45" />
      <circle cx={x} cy={y} r="6.5" fill="#ffffff" />
      <circle cx={x - 2} cy={y - 2} r="2" fill="#dfe6ff" />
    </g>
  );
}

function RouletteStage({ bet, setBet, outcome, playing, animKey }: StageProps) {
  const r = outcome?.result ?? {};
  const num = asNumber(pick(r, ["number", "landed", "result"]));
  const revealed = useRevealDelay(animKey, outcome, 1200);
  const betKind = asString(bet.betKind) ?? "red";
  const pickNum = asNumber(bet.pick);
  const spinning = (playing || (outcome && !revealed)) && !revealed;
  return (
    <div>
      <StageHint>European wheel — red/black pays ×2, a straight number pays ×36.</StageHint>
      <ChoiceRow
        options={[
          { value: "red", label: "Red ×2" },
          { value: "black", label: "Black ×2" },
          { value: "even", label: "Even ×2" },
          { value: "odd", label: "Odd ×2" },
          { value: "straight", label: "Straight ×36" },
        ]}
        value={betKind}
        onPick={(v) => setBet({ betKind: v })}
        disabled={playing}
      />
      {betKind === "straight" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 5, marginTop: 10 }}>
          {ROULETTE_NUMBERS.map((n) => {
            const isRed = RED_NUMS.has(n);
            const active = pickNum === n;
            return (
              <button
                key={n}
                type="button"
                onClick={() => setBet({ pick: n })}
                disabled={playing}
                style={{
                  minHeight: 44,
                  borderRadius: 8,
                  border: `1px solid ${active ? "var(--gold, var(--color-gold))" : "var(--border-soft, var(--color-line-soft))"}`,
                  background: active ? "rgba(242,194,48,.25)" : n === 0 ? "var(--win, var(--color-win))" : isRed ? "var(--live, var(--color-live))" : "var(--bg-card-2, var(--color-steel-2))",
                  color: "var(--text, var(--color-ice))",
                  fontWeight: 800,
                  fontSize: 13,
                  cursor: "pointer",
                }}
              >
                {n}
              </button>
            );
          })}
        </div>
      )}
      {/* Wheel — a real European wheel: wooden rim, ball track, 37
          coloured pockets in true wheel order with legible numbers,
          and a centre cone showing the landed number. 300px across
          on desktop (240px below 480px — see .mp-wheel-scale in
          globals.css, so the whole wheel fits above the sticky stake
          panel on a phone), pocket numbers 14px so they read at a
          glance at normal size. The whole wheel (pockets + ball +
          centre) spins while a round is in flight; once it stops,
          the ball rests on the track at the landed pocket. */}
      <div className="mp-wheel-wrap" style={{ display: "grid", placeItems: "center", marginTop: 20 }}>
        <div className="mp-wheel-scale">
        <div
          style={{
            position: "relative",
            width: 300,
            height: 300,
            animation: spinning ? "mp-spin 1.1s linear" : undefined,
          }}
        >
          <svg
            width="300"
            height="300"
            viewBox="0 0 300 300"
            aria-hidden="true"
            style={{ position: "absolute", inset: 0, fontFamily: "var(--font-body)" }}
          >
            <defs>
              <radialGradient id="roulette-rim" cx="50%" cy="38%" r="75%">
                <stop offset="0%" stopColor="#5a3a20" />
                <stop offset="70%" stopColor="#33200f" />
                <stop offset="100%" stopColor="#1d1006" />
              </radialGradient>
              <radialGradient id="roulette-cone" cx="50%" cy="42%" r="65%">
                <stop offset="0%" stopColor="#2b3358" />
                <stop offset="100%" stopColor="#10142a" />
              </radialGradient>
            </defs>
            {/* Wooden rim */}
            <circle cx="150" cy="150" r="150" fill="url(#roulette-rim)" />
            <circle cx="150" cy="150" r="150" fill="none" stroke="#0a0c18" strokeWidth="1" />
            {/* Ball track */}
            <circle cx="150" cy="150" r="140" fill="#1b2340" />
            <circle cx="150" cy="150" r="140" fill="none" stroke="#F2C230" strokeOpacity="0.55" strokeWidth="1.5" />
            {/* Pockets in true European order */}
            {EUROPEAN_ORDER.map((n, i) => {
              const a0 = i * POCKET_STEP - 90;
              const a1 = a0 + POCKET_STEP;
              const fill = n === 0 ? "#1e7a46" : RED_NUMS.has(n) ? "#b3272e" : "#141828";
              return <path key={n} d={wedgePath(150, 150, 124, 76, a0, a1)} fill={fill} stroke="#070812" strokeWidth="1" />;
            })}
            <circle cx="150" cy="150" r="124" fill="none" stroke="#F2C230" strokeOpacity="0.45" strokeWidth="1" />
            {/* Pocket numbers, radial, legible at a glance */}
            {EUROPEAN_ORDER.map((n) => {
              const angle = pocketAngle(n) + POCKET_STEP / 2;
              const [x, y] = polar(150, 150, 100, angle);
              return (
                <text
                  key={n}
                  x={x}
                  y={y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="14"
                  fontWeight="800"
                  fill="#FFF6D8"
                  transform={`rotate(${angle + 90} ${x} ${y})`}
                >
                  {n}
                </text>
              );
            })}
            {/* Centre cone */}
            <circle cx="150" cy="150" r="76" fill="url(#roulette-cone)" />
            <circle cx="150" cy="150" r="76" fill="none" stroke="#F2C230" strokeOpacity="0.6" strokeWidth="1.5" />
            {/* Ball at rest on the track before any round is played —
                parked at the top by the 0 pocket, so the wheel never
                looks ball-less. Hidden once a round starts; it only
                reappears at the landed pocket once the round is
                revealed (below). */}
            {!outcome && !playing && (() => {
              const [bx, by] = polar(150, 150, 132, pocketAngle(0) + POCKET_STEP / 2);
              return <RouletteBall x={bx} y={by} />;
            })()}
            {/* Ball on the track at the landed pocket, once revealed */}
            {outcome && revealed && num !== undefined && (() => {
              const [bx, by] = polar(150, 150, 132, pocketAngle(num) + POCKET_STEP / 2);
              return <RouletteBall x={bx} y={by} />;
            })()}
          </svg>
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: "50%",
              transform: "translate(-50%, -50%)",
              width: 116,
              height: 116,
              borderRadius: "50%",
              border: "3px solid var(--gold, var(--color-gold))",
              background: "var(--bg-card, var(--color-steel))",
              display: "grid",
              placeItems: "center",
              fontFamily: "var(--font-display)",
              fontSize: 40,
              fontWeight: 800,
              color:
                num !== undefined && RED_NUMS.has(num)
                  ? "var(--live, var(--color-live))"
                  : num === 0
                    ? "var(--win, var(--color-win))"
                    : "var(--text, var(--color-ice))",
            }}
          >
            {spinning ? (
              <CyclingText values={ROULETTE_NUMBERS} active final={num ?? 0} />
            ) : outcome && num !== undefined ? (
              num
            ) : (
              "·"
            )}
          </div>
        </div>
        </div>
      </div>
      {outcome && revealed && num !== undefined && (
        <p style={{ textAlign: "center", color: "var(--text-2, var(--color-muted))", fontSize: 13, margin: "6px 0 0" }}>
          Ball landed on {num} ({num === 0 ? "green" : RED_NUMS.has(num) ? "red" : "black"}) — you bet{" "}
          {betKind === "straight" ? `straight ${pickNum ?? "—"}` : betKind}
        </p>
      )}
    </div>
  );
}
STAGES["mini-roulette"] = RouletteStage;
STAGES["royale-roulette"] = RouletteStage;

/* ---------------- baccarat ---------------- */

function BaccaratStage({ bet, setBet, outcome, playing, animKey }: StageProps) {
  const r = outcome?.result ?? {};
  const playerTotal = asNumber(pick(r, ["playerTotal", "player", "playerScore"]));
  const bankerTotal = asNumber(pick(r, ["bankerTotal", "banker", "bankerScore"]));
  // The server sends no winner — derive it from the totals.
  const winner =
    playerTotal !== undefined && bankerTotal !== undefined
      ? playerTotal > bankerTotal
        ? "player"
        : playerTotal < bankerTotal
          ? "banker"
          : "tie"
      : "";
  const revealed = useRevealDelay(animKey, outcome);
  const side = asString(bet.side) ?? "player";
  return (
    <div>
      <StageHint>Player / Banker pays ×2, Tie pays ×9. Closest to 9 wins.</StageHint>
      <ChoiceRow
        options={[
          { value: "player", label: "Player ×2" },
          { value: "banker", label: "Banker ×2" },
          { value: "tie", label: "Tie ×9" },
        ]}
        value={side}
        onPick={(v) => setBet({ side: v })}
        disabled={playing}
      />
      <div style={{ display: "flex", justifyContent: "center", gap: 24, marginTop: 22, minHeight: 80, alignItems: "center" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontFamily: "var(--font-display)", fontSize: 34, fontWeight: 800 }}>
            {outcome && revealed && playerTotal !== undefined ? playerTotal : "–"}
          </div>
          <div style={sectionLabel}>Player</div>
        </div>
        <div style={{ fontSize: 20, fontWeight: 800, color: "var(--text-2, var(--color-muted))" }}>VS</div>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontFamily: "var(--font-display)", fontSize: 34, fontWeight: 800 }}>
            {outcome && revealed && bankerTotal !== undefined ? bankerTotal : "–"}
          </div>
          <div style={sectionLabel}>Banker</div>
        </div>
      </div>
      {outcome && revealed && winner && (
        <p style={{ textAlign: "center", color: "var(--text-2, var(--color-muted))", fontSize: 13 }}>
          Winner: {winner} — you bet {side}
        </p>
      )}
    </div>
  );
}
STAGES["baccarat"] = BaccaratStage;

/* ---------------- three-card-poker ---------------- */

function ThreeCardStage({ outcome, animKey }: StageProps) {
  const r = outcome?.result ?? {};
  const cards = asStringArray(pick(r, ["cards"])) ?? null;
  const handName = asString(pick(r, ["hand"])) ?? "";
  const revealed = useRevealDelay(animKey, outcome);
  return (
    <div>
      <StageHint>Pair Plus — a pair or better pays. Trips pays ×4.</StageHint>
      <div style={{ display: "flex", justifyContent: "center", gap: 10, marginTop: 16, minHeight: 84 }}>
        {outcome && !revealed ? (
          <>
            <div style={{ animation: "mp-flip 900ms ease" }}><PlayingCard label="?" /></div>
            <div style={{ animation: "mp-flip 900ms ease" }}><PlayingCard label="?" /></div>
            <div style={{ animation: "mp-flip 900ms ease" }}><PlayingCard label="?" /></div>
          </>
        ) : outcome && cards ? (
          cards.map((c, i) => <PlayingCard key={i} label={cardLabel(c)} />)
        ) : (
          <>
            <PlayingCard label="?" />
            <PlayingCard label="?" />
            <PlayingCard label="?" />
          </>
        )}
      </div>
      {outcome && revealed && handName && (
        <p style={{ textAlign: "center", fontSize: 15, fontWeight: 800, marginTop: 10 }}>{handName}</p>
      )}
    </div>
  );
}
STAGES["three-card-poker"] = ThreeCardStage;

/* ---------------- sic-bo ---------------- */

function SicBoStage({ bet, setBet, outcome, playing, animKey }: StageProps) {
  const r = outcome?.result ?? {};
  const dice = asNumberArray(pick(r, ["dice", "rolls", "values"])) ?? null;
  const total = asNumber(pick(r, ["total", "sum"])) ?? (dice ? dice.reduce((a, b) => a + b, 0) : undefined);
  const revealed = useRevealDelay(animKey, outcome);
  const betVal = asString(bet.bet) ?? "big";
  return (
    <div>
      <StageHint>Big (11–17) or Small (4–10) pays ×2. Triples lose.</StageHint>
      <ChoiceRow
        options={[
          { value: "big", label: "Big 11–17" },
          { value: "small", label: "Small 4–10" },
        ]}
        value={betVal}
        onPick={(v) => setBet({ bet: v })}
        disabled={playing}
      />
      <div style={{ display: "flex", justifyContent: "center", gap: 12, marginTop: 20, minHeight: 60 }}>
        {outcome && !revealed ? (
          <>
            <Die value={<CyclingText values={DICE_CYCLE} active final={dice?.[0] ?? 1} />} />
            <Die value={<CyclingText values={DICE_CYCLE} active final={dice?.[1] ?? 1} />} />
            <Die value={<CyclingText values={DICE_CYCLE} active final={dice?.[2] ?? 1} />} />
          </>
        ) : outcome && dice ? (
          dice.map((d, i) => <Die key={i} value={d} />)
        ) : (
          <>
            <Die value="?" />
            <Die value="?" />
            <Die value="?" />
          </>
        )}
      </div>
      {outcome && revealed && total !== undefined && (
        <p style={{ textAlign: "center", fontSize: 15, fontWeight: 800, marginTop: 12 }}>
          Total {total} — {total >= 11 ? "Big" : "Small"}
        </p>
      )}
    </div>
  );
}
STAGES["sic-bo"] = SicBoStage;

/* ---------------- blackjack-vip ---------------- */

function BlackjackStage({ outcome, animKey }: StageProps) {
  const r = outcome?.result ?? {};
  const player = asStringArray(pick(r, ["player", "playerHand", "playerCards"])) ?? null;
  const dealer = asStringArray(pick(r, ["dealer", "dealerHand", "dealerCards"])) ?? null;
  const playerTotal = asNumber(pick(r, ["playerTotal", "playerValue"]));
  const dealerTotal = asNumber(pick(r, ["dealerTotal", "dealerValue"]));
  const isBJ = pick(r, ["blackjack", "isBlackjack"]) === true;
  const revealed = useRevealDelay(animKey, outcome);
  return (
    <div>
      <StageHint>Blackjack pays 3:2. One draw per round — the server deals both hands.</StageHint>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={sectionLabel}>Your hand{playerTotal !== undefined && outcome && revealed ? ` · ${playerTotal}` : ""}</span>
        {isBJ && outcome && revealed && <span style={{ fontSize: 12, fontWeight: 800, color: "var(--gold-2, var(--color-gold-2))" }}>BLACKJACK</span>}
      </div>
      <div style={{ display: "flex", gap: 8, minHeight: 84 }}>
        {outcome && !revealed ? (
          <>
            <div style={{ animation: "mp-flip 900ms ease" }}><PlayingCard label="?" /></div>
            <div style={{ animation: "mp-flip 900ms ease" }}><PlayingCard label="?" /></div>
          </>
        ) : outcome && player ? (
          player.map((c, i) => <PlayingCard key={i} label={cardLabel(c)} />)
        ) : (
          <>
            <PlayingCard label="?" />
            <PlayingCard label="?" />
          </>
        )}
      </div>
      <div style={sectionLabel}>Dealer{dealerTotal !== undefined && outcome && revealed ? ` · ${dealerTotal}` : ""}</div>
      <div style={{ display: "flex", gap: 8, minHeight: 84 }}>
        {outcome && !revealed ? (
          <>
            <div style={{ animation: "mp-flip 900ms ease" }}><PlayingCard label="?" /></div>
            <div style={{ animation: "mp-flip 900ms ease" }}><PlayingCard label="?" /></div>
          </>
        ) : outcome && dealer ? (
          dealer.map((c, i) => <PlayingCard key={i} label={cardLabel(c)} />)
        ) : (
          <>
            <PlayingCard label="?" />
            <PlayingCard label="?" />
          </>
        )}
      </div>
    </div>
  );
}
STAGES["blackjack-vip"] = BlackjackStage;

/* ---------------- texas-poker-room ---------------- */

function TexasStage({ outcome, animKey }: StageProps) {
  const r = outcome?.result ?? {};
  const playerCards = asStringArray(pick(r, ["playerCards", "cards", "hand"])) ?? null;
  const dealerCards = asStringArray(pick(r, ["dealerCards"])) ?? null;
  const playerHandName = asString(pick(r, ["playerHand"])) ?? "";
  const houseHandName = asString(pick(r, ["houseHand"])) ?? "";
  const revealed = useRevealDelay(animKey, outcome);
  return (
    <div>
      <StageHint>Best hand wins — press Play to deal five cards each.</StageHint>
      <div style={sectionLabel}>Your hand</div>
      <div style={{ display: "flex", justifyContent: "center", gap: 8, minHeight: 84, flexWrap: "wrap" }}>
        {outcome && !revealed ? (
          [0, 1, 2, 3, 4].map((i) => (
            <div key={i} style={{ animation: "mp-flip 900ms ease" }}>
              <PlayingCard label="?" />
            </div>
          ))
        ) : outcome && playerCards ? (
          playerCards.map((c, i) => <PlayingCard key={i} label={cardLabel(c)} />)
        ) : (
          [0, 1, 2, 3, 4].map((i) => <PlayingCard key={i} label="?" />)
        )}
      </div>
      {outcome && revealed && playerHandName && (
        <p style={{ textAlign: "center", fontSize: 15, fontWeight: 800, marginTop: 10 }}>{playerHandName}</p>
      )}
      <div style={sectionLabel}>House hand</div>
      <div style={{ display: "flex", justifyContent: "center", gap: 8, minHeight: 84, flexWrap: "wrap" }}>
        {outcome && !revealed ? (
          [0, 1, 2, 3, 4].map((i) => (
            <div key={i} style={{ animation: "mp-flip 900ms ease" }}>
              <PlayingCard label="?" />
            </div>
          ))
        ) : outcome && dealerCards ? (
          dealerCards.map((c, i) => <PlayingCard key={i} label={cardLabel(c)} />)
        ) : (
          [0, 1, 2, 3, 4].map((i) => <PlayingCard key={i} label="?" />)
        )}
      </div>
      {outcome && revealed && houseHandName && (
        <p style={{ textAlign: "center", fontSize: 15, fontWeight: 800, marginTop: 10 }}>{houseHandName}</p>
      )}
    </div>
  );
}
STAGES["texas-poker-room"] = TexasStage;

/* ---------------- spin-da-bottle ---------------- */

function BottleStage({ outcome, playing, animKey }: StageProps) {
  const r = outcome?.result ?? {};
  const landed = asString(pick(r, ["landed", "segment", "result"])) ?? asNumber(pick(r, ["landed", "segment"]))?.toString() ?? "";
  const revealed = useRevealDelay(animKey, outcome, 1100);
  const angle = outcome && revealed ? 360 * 4 + ((landed.length * 47) % 360) : playing || (outcome && !revealed) ? 360 * 4 : 0;
  return (
    <div>
      <StageHint>Spin the bottle — where it stops decides the prize.</StageHint>
      <div style={{ display: "grid", placeItems: "center", marginTop: 12, minHeight: 150 }}>
        <div
          style={{
            width: 140,
            height: 140,
            borderRadius: "50%",
            border: "2px solid var(--border, var(--color-line-gold))",
            background: "radial-gradient(circle, rgba(242,194,48,.12), transparent 70%)",
            display: "grid",
            placeItems: "center",
            transform: `rotate(${angle}deg)`,
            transition: "transform 1.1s cubic-bezier(.2,.7,.3,1)",
          }}
        >
          <div style={{ fontSize: 54, transform: "rotate(45deg)" }}>🍾</div>
        </div>
      </div>
      {outcome && revealed && landed && (
        <p style={{ textAlign: "center", fontSize: 15, fontWeight: 800, marginTop: 8 }}>Landed on: {landed}</p>
      )}
    </div>
  );
}
STAGES["spin-da-bottle"] = BottleStage;

/* ---------------- golden-reels ---------------- */

const REEL_SYMBOLS = ["7", "★", "◆", "●", "▲"];

function ReelsStage({ outcome, playing, animKey }: StageProps) {
  const r = outcome?.result ?? {};
  const reels = asStringArray(pick(r, ["reels", "symbols", "result"])) ?? null;
  const revealed = useRevealDelay(animKey, outcome, 1000);
  const spinning = playing || (outcome && !revealed);
  return (
    <div>
      <StageHint>3-reel slot — 777 pays ×20. Press Play to spin.</StageHint>
      <div style={{ display: "flex", justifyContent: "center", gap: 10, marginTop: 16 }}>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            style={{
              width: 84,
              height: 96,
              borderRadius: 12,
              background: "var(--bg-card, var(--color-steel))",
              color: "var(--text, var(--color-ice))",
              display: "grid",
              placeItems: "center",
              fontFamily: "var(--font-display)",
              fontSize: 40,
              fontWeight: 800,
              border: "2px solid var(--gold, var(--color-gold))",
              overflow: "hidden",
            }}
          >
            {spinning ? (
              <CyclingText values={REEL_SYMBOLS} active final={reels?.[i] ?? "7"} />
            ) : outcome && reels ? (
              reels[i] ?? "7"
            ) : (
              "7"
            )}
          </div>
        ))}
      </div>
      {outcome && revealed && reels && reels[0] === reels[1] && reels[1] === reels[2] && (
        <p style={{ textAlign: "center", fontSize: 15, fontWeight: 800, color: "var(--gold-2, var(--color-gold-2))", marginTop: 10 }}>
          Three of a kind — {reels[0]} {reels[0]} {reels[0]}!
        </p>
      )}
    </div>
  );
}
STAGES["golden-reels"] = ReelsStage;

/* ---------------- penalty-shoot-out ---------------- */

const SHOT_SPOTS = [
  { label: "Top left", pos: { left: "8%", top: "10%" } },
  { label: "Top right", pos: { left: "76%", top: "10%" } },
  { label: "Bottom left", pos: { left: "8%", top: "62%" } },
  { label: "Bottom right", pos: { left: "76%", top: "62%" } },
  { label: "Centre", pos: { left: "42%", top: "36%" } },
];
const PENALTY_LADDER = [1.56, 2.6, 4.16, 7.28, 12.5];

function PenaltyStage({ bet, setBet, outcome, playing, animKey }: StageProps) {
  const r = outcome?.result ?? {};
  const outcomes = asStringArray(pick(r, ["outcomes"])) ?? null;
  const goals = asNumber(pick(r, ["goals"])) ?? (outcomes ? outcomes.filter((o) => o === "goal").length : undefined);
  const revealed = useRevealDelay(animKey, outcome, 1400);
  const chosen = (Array.isArray(bet.shots) ? (bet.shots as unknown[]) : []).map((s) => Number(s)) as number[];
  const [shotIdx, setShotIdx] = useState(0);
  const [prevAnimKey, setPrevAnimKey] = useState(animKey);
  if (prevAnimKey !== animKey) {
    setPrevAnimKey(animKey);
    setShotIdx(0);
  }
  // Reveal one shot at a time after the draw.
  const shown = outcome && revealed ? 5 : outcome ? Math.min(5, shotIdx) : 0;
  useEffect(() => {
    if (!outcome || revealed) return;
    const id = setInterval(() => setShotIdx((x) => Math.min(5, x + 1)), 280);
    return () => clearInterval(id);
  }, [outcome, revealed]);
  return (
    <div>
      <StageHint>Pick a corner for each of your 5 shots, then press Play. Ladder: 1.56 → 2.6 → 4.16 → 7.28 → 12.5.</StageHint>
      <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
        {chosen.map((c, i) => (
          <select
            key={i}
            value={c}
            disabled={playing}
            onChange={(e) => {
              const next = [...chosen];
              next[i] = Number(e.target.value);
              setBet({ shots: next });
            }}
            aria-label={`Shot ${i + 1} corner`}
            style={{ flex: 1, minWidth: 0, padding: "12px 4px", borderRadius: 8, background: "var(--bg-page, var(--color-navy))", color: "var(--text, var(--color-ice))", border: "1px solid var(--border, var(--color-line-gold))", fontSize: 12, fontWeight: 700 }}
          >
            {SHOT_SPOTS.map((s, j) => (
              <option key={j} value={j}>
                {i + 1}: {s.label}
              </option>
            ))}
          </select>
        ))}
      </div>
      <div style={{ position: "relative", height: 150, borderRadius: 12, border: "2px solid var(--text, var(--color-ice))", borderBottom: "none", background: "linear-gradient(180deg, rgba(62,217,126,.12), transparent)" }}>
        {SHOT_SPOTS.map((s, j) => (
          <div key={j} style={{ position: "absolute", ...s.pos, width: 34, height: 34, borderRadius: "50%", border: "1px dashed rgba(255,246,216,.4)", display: "grid", placeItems: "center", fontSize: 13, fontWeight: 800 }}>
            {chosen.includes(j) ? "●" : ""}
          </div>
        ))}
        <div style={{ position: "absolute", left: "50%", bottom: -14, transform: "translateX(-50%)", fontSize: 30 }}>⚽</div>
      </div>
      <div style={{ display: "flex", gap: 6, marginTop: 22 }}>
        {PENALTY_LADDER.map((m, i) => {
          const made = outcomes ? outcomes[i] === "goal" : false;
          const done = outcome ? i < shown : false;
          return (
            <div
              key={i}
              style={{
                flex: 1,
                textAlign: "center",
                padding: "8px 2px",
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 800,
                background: done ? (made ? "rgba(62,217,126,.2)" : "rgba(255,138,128,.15)") : "var(--bg-odds, rgba(255,246,216,.05))",
                border: `1px solid ${done ? (made ? "var(--win, var(--color-win))" : "var(--lose, var(--color-lose))") : "var(--border-soft, var(--color-line-soft))"}`,
              }}
            >
              {done ? (made ? "✓ GOAL" : "✕ SAVED") : `×${m}`}
            </div>
          );
        })}
      </div>
      {outcome && revealed && goals !== undefined && (
        <p style={{ textAlign: "center", color: "var(--text-2, var(--color-muted))", fontSize: 13, marginTop: 8 }}>
          {goals} of 5 goals scored
        </p>
      )}
    </div>
  );
}
STAGES["penalty-shoot-out"] = PenaltyStage;

/* ---------------- mines ---------------- */

function MinesStage({ bet, setBet, outcome, playing, animKey, play }: StageProps) {
  const r = outcome?.result ?? {};
  const minePositions = asNumberArray(pick(r, ["minePositions", "mines", "mineCells"])) ?? null;
  const safeCount = asNumber(pick(r, ["safeCount"])) ?? 0;
  const revealed = useRevealDelay(animKey, outcome);
  const mineCount = asNumber(bet.mines) ?? 3;
  const mineSet = new Set(minePositions ?? []);
  // The server reveals safe cells in a shuffled order it does not
  // return, so the first `safeCount` non-mine cells (by index) are
  // shown as revealed safe cells.
  const safeCells = new Set<number>();
  if (outcome && revealed && minePositions !== null) {
    let n = 0;
    for (let i = 0; i < 25 && n < safeCount; i++) {
      if (!mineSet.has(i)) {
        safeCells.add(i);
        n++;
      }
    }
  }
  const hitMine = minePositions !== null && safeCount < 25 - minePositions.length;

  async function reveal() {
    await play({ cells: 25, mines: mineCount });
  }

  return (
    <div>
      <StageHint>Choose how many mines, then press Play — the server reveals the board.</StageHint>
      <ChoiceRow
        options={[
          { value: 3, label: "3 mines" },
          { value: 5, label: "5 mines" },
          { value: 10, label: "10 mines" },
        ]}
        value={mineCount}
        onPick={(v) => setBet({ mines: v })}
        disabled={playing}
      />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 6, marginTop: 12 }}>
        {Array.from({ length: 25 }, (_, i) => {
          const isMine = outcome && revealed && mineSet.has(i);
          const isSafe = outcome && revealed && safeCells.has(i);
          return (
            <div
              key={i}
              style={{
                aspectRatio: "1",
                borderRadius: 8,
                border: "1px solid var(--border-soft, var(--color-line-soft))",
                background: isMine
                  ? "rgba(255,138,128,.3)"
                  : isSafe
                    ? "rgba(62,217,126,.25)"
                    : "var(--bg-odds, rgba(255,246,216,.05))",
                color: "var(--text, var(--color-ice))",
                fontSize: 18,
                fontWeight: 800,
                display: "grid",
                placeItems: "center",
                animation: outcome && revealed && (isMine || isSafe) ? "mp-pop 300ms ease" : undefined,
              }}
              aria-label={`Cell ${i + 1}${isMine ? " mine" : isSafe ? " safe" : ""}`}
            >
              {isMine ? "✕" : isSafe ? "◆" : ""}
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <button type="button" className="btn-gold apx-btn-primary" style={{ flex: 1 }} onClick={reveal} disabled={playing}>
          Reveal the board
        </button>
      </div>
      {outcome && revealed && (
        <p style={{ textAlign: "center", color: "var(--text-2, var(--color-muted))", fontSize: 13, marginTop: 10 }}>
          {hitMine ? `Mine hit — ${safeCount} safe cell${safeCount === 1 ? "" : "s"} before it` : `${safeCount} safe cells revealed`}
        </p>
      )}
    </div>
  );
}
STAGES["mines"] = MinesStage;

/* ---------------- plinko ---------------- */

const PLINKO_BINS = [29, 9, 4, 2, 1, 2, 4, 9, 29];

function PlinkoStage({ outcome, playing, animKey }: StageProps) {
  const r = outcome?.result ?? {};
  const bin = asNumber(pick(r, ["bin", "binIndex", "slot"]));
  const binMult = asNumber(pick(r, ["binMultiplier", "binMult"]));
  const bins = asNumberArray(pick(r, ["bins"])) ?? PLINKO_BINS;
  const revealed = useRevealDelay(animKey, outcome, 1200);
  const dropping = playing || (outcome && !revealed);
  return (
    <div>
      <StageHint>8 rows, 9 bins — the edges pay ×29. Press Play to drop the ball.</StageHint>
      <div style={{ position: "relative", height: 170, borderRadius: 12, background: "var(--bg-card-2, rgba(255,246,216,.03))", border: "1px solid var(--border-soft, var(--color-line-soft))", overflow: "hidden" }}>
        {/* peg rows */}
        {[0, 1, 2, 3, 4, 5, 6, 7].map((row) => (
          <div key={row} style={{ position: "absolute", left: 0, right: 0, top: 14 + row * 16, display: "flex", justifyContent: "center", gap: 14 }}>
            {Array.from({ length: row + 3 }, (_, i) => (
              <span key={i} style={{ width: 5, height: 5, borderRadius: "50%", background: "rgba(255,246,216,.35)" }} />
            ))}
          </div>
        ))}
        {dropping && (
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: 8,
              width: 14,
              height: 14,
              borderRadius: "50%",
              background: "var(--gold, var(--color-gold))",
              transform: "translateX(-50%)",
              animation: "mp-drop 1.1s ease-in forwards",
            }}
          />
        )}
        {outcome && revealed && bin !== undefined && (
          <div
            style={{
              position: "absolute",
              left: `${(bin / (bins.length - 1)) * 86 + 4}%`,
              top: 138,
              width: 16,
              height: 16,
              borderRadius: "50%",
              background: "var(--gold, var(--color-gold))",
              animation: "mp-pop 300ms ease",
            }}
          />
        )}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${bins.length}, 1fr)`, gap: 4, marginTop: 10 }}>
        {bins.map((m, i) => (
          <div
            key={i}
            style={{
              textAlign: "center",
              padding: "6px 0",
              borderRadius: 6,
              fontSize: 11,
              fontWeight: 800,
              background: outcome && revealed && i === bin ? "rgba(242,194,48,.3)" : "var(--bg-odds, rgba(255,246,216,.05))",
              border: `1px solid ${outcome && revealed && i === bin ? "var(--gold, var(--color-gold))" : "var(--border-soft, var(--color-line-soft))"}`,
            }}
          >
            ×{m}
          </div>
        ))}
      </div>
      {outcome && revealed && bin !== undefined && (
        <p style={{ textAlign: "center", color: "var(--text-2, var(--color-muted))", fontSize: 13, marginTop: 8 }}>
          Ball landed in bin {bin + 1} — pays ×{binMult ?? bins[bin]}
        </p>
      )}
    </div>
  );
}
STAGES["plinko"] = PlinkoStage;

/* ---------------- limbo ---------------- */

function LimboStage({ bet, setBet, outcome, playing, animKey }: StageProps) {
  const r = outcome?.result ?? {};
  // Server sends `roll` (a 0–1 fraction) and `rolledMultiplier`
  // (0.97 / roll, 2dp). Prefer the server value; otherwise derive it.
  const rolledMultiplier = asNumber(pick(r, ["rolledMultiplier"]));
  const roll = asNumber(pick(r, ["roll", "rolled"]));
  const rolled =
    rolledMultiplier ?? (roll !== undefined && roll > 0 ? Math.round((0.97 / roll) * 100) / 100 : undefined);
  const revealed = useRevealDelay(animKey, outcome);
  const target = asNumber(bet.target) ?? 2;
  return (
    <div>
      <StageHint>Set a target — the roll must reach it. Pays target × 0.97, max target 20.</StageHint>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <input
          type="range"
          min={1.01}
          max={20}
          step={0.1}
          value={target}
          disabled={playing}
          onChange={(e) => setBet({ target: Number(e.target.value) })}
          aria-label="Limbo target multiplier"
          style={{ flex: 1, accentColor: "var(--gold, var(--color-gold))" }}
        />
        <span style={{ fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 800, color: "var(--gold-2, var(--color-gold-2))", minWidth: 64, textAlign: "right" }}>
          ×{target.toFixed(2)}
        </span>
      </div>
      <div style={{ fontSize: 13, color: "var(--text-2, var(--color-muted))", marginTop: 4 }}>
        Pays ×{(target * 0.97).toFixed(2)} on a win
      </div>
      <div style={{ display: "grid", placeItems: "center", marginTop: 18, minHeight: 90 }}>
        {outcome && !revealed ? (
          <div style={{ fontFamily: "var(--font-display)", fontSize: 40, fontWeight: 800, animation: "mp-spin 900ms linear" }}>…</div>
        ) : outcome && rolled !== undefined ? (
          <div style={{ textAlign: "center", animation: "mp-pop 300ms ease" }}>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 40, fontWeight: 800, color: rolled >= target ? "var(--win, var(--color-win))" : "var(--lose, var(--color-lose))" }}>
              ×{rolled.toFixed(2)}
            </div>
            <div style={{ fontSize: 13, color: "var(--text-2, var(--color-muted))", marginTop: 4 }}>
              Rolled ×{rolled.toFixed(2)} vs target ×{target.toFixed(2)}
            </div>
          </div>
        ) : (
          <div style={{ color: "var(--text-3, var(--color-muted-2))", fontSize: 14 }}>No roll yet</div>
        )}
      </div>
    </div>
  );
}
STAGES["limbo"] = LimboStage;

/* ---------------- tower-climb ---------------- */

const TOWER_STEPS = [1, 1.5, 2, 2.8, 3.8, 5, 6.5, 8, 9, 10];

function TowerStage({ bet, setBet, outcome, playing, animKey }: StageProps) {
  const r = outcome?.result ?? {};
  const reached = asNumber(pick(r, ["stepReached", "reached", "step", "level"]));
  const survived = pick(r, ["survived", "safe"]) === true || (outcome?.won ?? false);
  const revealed = useRevealDelay(animKey, outcome);
  const step = asNumber(bet.step) ?? 3;
  return (
    <div>
      <StageHint>Climb to your step — survive it to win the ladder multiplier.</StageHint>
      <ChoiceRow
        options={TOWER_STEPS.map((m, i) => ({ value: i + 1, label: `Step ${i + 1} ×${m}` }))}
        value={step}
        onPick={(v) => setBet({ step: v })}
        disabled={playing}
      />
      <div style={{ display: "flex", flexDirection: "column-reverse", gap: 4, marginTop: 16 }}>
        {TOWER_STEPS.map((m, i) => {
          const isTarget = i + 1 === step;
          const isReached = outcome && revealed && reached !== undefined && i + 1 <= reached;
          const fellHere = outcome && revealed && reached !== undefined && !survived && i + 1 === reached + 1;
          return (
            <div
              key={i}
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "7px 12px",
                borderRadius: 8,
                fontSize: 13,
                fontWeight: 800,
                background: fellHere
                  ? "rgba(255,138,128,.2)"
                  : isReached
                    ? "rgba(62,217,126,.18)"
                    : isTarget
                      ? "rgba(242,194,48,.14)"
                      : "var(--bg-odds, rgba(255,246,216,.04))",
                border: `1px solid ${isTarget ? "var(--gold, var(--color-gold))" : "var(--border-soft, var(--color-line-soft))"}`,
              }}
            >
              <span>Step {i + 1}</span>
              <span>×{m} {fellHere ? "— fell here" : isReached ? "✓" : ""}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
STAGES["tower-climb"] = TowerStage;

/* ---------------- golden-catch ---------------- */

function CatchStage({ outcome, animKey }: StageProps) {
  const r = outcome?.result ?? {};
  const fish = asString(pick(r, ["catch"])) ?? "";
  const golden = fish === "Golden Koi";
  const revealed = useRevealDelay(animKey, outcome);
  return (
    <div>
      <StageHint>Cast your line — catch fish, and a golden koi doubles the pot.</StageHint>
      <div style={{ display: "grid", placeItems: "center", minHeight: 130, borderRadius: 12, background: "linear-gradient(180deg, var(--bg-card-2, var(--color-steel-2)), var(--bg-page, var(--color-navy)))", border: "1px solid var(--border-soft, var(--color-line-soft))", marginTop: 8 }}>
        {outcome && !revealed ? (
          <div style={{ fontSize: 40, animation: "mp-drop 900ms ease" }}>🎣</div>
        ) : outcome && revealed ? (
          <div style={{ textAlign: "center", animation: "mp-pop 300ms ease" }}>
            <div style={{ fontSize: 40 }}>{golden ? "🐟✨" : "🐟"}</div>
            <div style={{ marginTop: 6, fontSize: 14, fontWeight: 800 }}>
              {fish || "Catch!"}
              {golden ? " — golden koi!" : ""}
            </div>
          </div>
        ) : (
          <div style={{ fontSize: 40 }}>🌊</div>
        )}
      </div>
      {outcome && revealed && (
        <p style={{ textAlign: "center", color: "var(--text-2, var(--color-muted))", fontSize: 13, marginTop: 10 }}>
          {golden ? "A golden koi doubled the pot." : "No golden koi this cast."}
        </p>
      )}
    </div>
  );
}
STAGES["golden-catch"] = CatchStage;

/* ---------------- gold-rush-derby ---------------- */

const HORSES = ["Thunder", "Gold Dust", "Midnight", "Comet"];
const HORSE_COLORS = ["#f2c230", "#8a7cff", "#e5322d", "#3ed97e"];

function DerbyStage({ bet, setBet, outcome, playing, animKey }: StageProps) {
  const r = outcome?.result ?? {};
  const winner = asNumber(pick(r, ["winner", "winningHorse", "first"]));
  const revealed = useRevealDelay(animKey, outcome, 1800);
  const racing = playing || (outcome && !revealed);
  const horse = asNumber(bet.horse) ?? 0;
  return (
    <div>
      <StageHint>Pick your horse — the winner pays ×4.</StageHint>
      <ChoiceRow
        options={HORSES.map((h, i) => ({ value: i, label: `${i + 1} · ${h}` }))}
        value={horse}
        onPick={(v) => setBet({ horse: v })}
        disabled={playing}
      />
      <div style={{ marginTop: 18, display: "flex", flexDirection: "column", gap: 10 }}>
        {HORSES.map((h, i) => {
          const isWinner = outcome && revealed && winner === i;
          const progress = racing ? 62 + ((i * 7 + 13) % 23) : outcome && revealed ? (isWinner ? 100 : 55 + ((i * 11) % 30)) : 0;
          return (
            <div key={i}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 800, marginBottom: 3 }}>
                <span style={{ color: HORSE_COLORS[i] }}>🐎 {h}</span>
                {isWinner && <span style={{ color: "var(--gold-2, var(--color-gold-2))" }}>WINNER</span>}
              </div>
              <div style={{ height: 10, borderRadius: 999, background: "var(--bg-odds, rgba(255,246,216,.08))", overflow: "hidden" }}>
                <div
                  style={{
                    height: "100%",
                    width: `${progress}%`,
                    background: HORSE_COLORS[i],
                    borderRadius: 999,
                    transition: racing ? "width 1.6s ease" : "width 400ms ease",
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
      {outcome && revealed && winner !== undefined && (
        <p style={{ textAlign: "center", color: "var(--text-2, var(--color-muted))", fontSize: 13, marginTop: 10 }}>
          Winner: {HORSES[winner] ?? `#${winner + 1}`} — you backed {HORSES[horse]}
        </p>
      )}
    </div>
  );
}
STAGES["gold-rush-derby"] = DerbyStage;

/* ---------------- jacks-or-better ---------------- */

function JacksStage({ outcome, playing, animKey, play, registerPlay, setPlayLabel }: StageProps) {
  const r = outcome?.result ?? {};
  const cards = asStringArray(pick(r, ["cards"])) ?? null;
  const handName = asString(pick(r, ["hand"])) ?? "";
  const [dealt, setDealt] = useState(false);
  const [holds, setHolds] = useState<number[]>([]);
  const revealed = useRevealDelay(animKey, outcome);

  const [prevAnimKey, setPrevAnimKey] = useState(animKey);
  if (prevAnimKey !== animKey) {
    setPrevAnimKey(animKey);
    setDealt(false);
    setHolds([]);
  }

  async function deal() {
    setHolds([]);
    await play({});
    setDealt(true);
  }
  async function draw() {
    await play({ hold: holds });
    setDealt(false);
  }

  useEffect(() => {
    registerPlay(dealt ? draw : deal);
    setPlayLabel(dealt ? "Draw" : "Deal cards");
    return () => registerPlay(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dealt, holds]);

  return (
    <div>
      <StageHint>
        {dealt ? "Tap cards to hold them, then press Draw." : "Deal five cards — hold the keepers and draw the rest."}
      </StageHint>
      <div style={{ display: "flex", justifyContent: "center", gap: 8, marginTop: 16, minHeight: 110, flexWrap: "wrap" }}>
        {outcome && !revealed ? (
          [0, 1, 2, 3, 4].map((i) => (
            <div key={i} style={{ animation: "mp-flip 900ms ease" }}>
              <PlayingCard label="?" />
            </div>
          ))
        ) : outcome && cards ? (
          cards.map((c, i) => {
            const held = holds.includes(i);
            return (
              <button
                key={i}
                type="button"
                disabled={!dealt || playing}
                onClick={() => setHolds((prev) => (prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]))}
                style={{
                  background: "none",
                  border: "none",
                  padding: 0,
                  cursor: dealt ? "pointer" : "default",
                  transform: held ? "translateY(-8px)" : undefined,
                  position: "relative",
                }}
                aria-label={`Card ${cardLabel(c)}${held ? " held" : ""}`}
              >
                <PlayingCard label={cardLabel(c)} />
                {held && (
                  <span style={{ position: "absolute", left: "50%", bottom: -18, transform: "translateX(-50%)", fontSize: 10, fontWeight: 800, color: "var(--gold-2, var(--color-gold-2))" }}>
                    HELD
                  </span>
                )}
              </button>
            );
          })
        ) : (
          [0, 1, 2, 3, 4].map((i) => <PlayingCard key={i} label="?" />)
        )}
      </div>
      {outcome && revealed && handName && (
        <p style={{ textAlign: "center", fontSize: 15, fontWeight: 800, marginTop: 14 }}>{handName}</p>
      )}
      <p style={{ textAlign: "center", color: "var(--text-3, var(--color-muted-2))", fontSize: 12, marginTop: 10 }}>
        Royal Flush pays ×10. The deal is free — only the draw stakes your bet.
      </p>
    </div>
  );
}
STAGES["jacks-or-better"] = JacksStage;

/* ---------------- scratch-card ---------------- */

function ScratchStage({ outcome, playing, animKey }: StageProps) {
  const r = outcome?.result ?? {};
  const symbols = asStringArray(pick(r, ["symbols", "grid", "result"])) ?? null;
  const [scratched, setScratched] = useState<number[]>([]);
  const [prevAnimKey, setPrevAnimKey] = useState(animKey);
  if (prevAnimKey !== animKey) {
    setPrevAnimKey(animKey);
    setScratched([]);
  }
  const revealed = scratched.length >= 9;
  return (
    <div>
      <StageHint>Buy a card, then scratch all 9 panels — match 3 symbols to win up to ×10.</StageHint>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginTop: 8 }}>
        {Array.from({ length: 9 }, (_, i) => {
          const done = scratched.includes(i);
          const sym = symbols?.[i] ?? "?";
          return (
            <button
              key={i}
              type="button"
              disabled={!outcome || playing || done}
              onClick={() => setScratched((p) => [...p, i])}
              style={{
                aspectRatio: "1",
                borderRadius: 10,
                border: "1px solid var(--border, var(--color-line-gold))",
                background: done ? "var(--text, var(--color-ice))" : "linear-gradient(135deg, var(--gold-3, var(--color-gold-3)), var(--gold, var(--color-gold)))",
                color: "var(--btn-primary-text)",
                fontSize: 26,
                fontWeight: 800,
                cursor: outcome && !done ? "pointer" : "default",
                animation: done ? "mp-pop 250ms ease" : undefined,
              }}
              aria-label={done ? `Revealed ${sym}` : `Scratch panel ${i + 1}`}
            >
              {done ? sym : "✦"}
            </button>
          );
        })}
      </div>
      {outcome && !revealed && symbols && (
        <p style={{ textAlign: "center", color: "var(--text-2, var(--color-muted))", fontSize: 13, marginTop: 10 }}>
          {scratched.length} of 9 scratched — keep going
        </p>
      )}
      {outcome && revealed && (
        <p style={{ textAlign: "center", color: "var(--text-2, var(--color-muted))", fontSize: 13, marginTop: 10 }}>
          Card fully scratched — match 3 to win.
        </p>
      )}
    </div>
  );
}
STAGES["scratch-card"] = ScratchStage;

/* ---------------- keno ---------------- */

function KenoStage({ bet, setBet, outcome, playing, animKey }: StageProps) {
  const r = outcome?.result ?? {};
  const drawn = asNumberArray(pick(r, ["drawn", "draw", "numbers"])) ?? null;
  const matches = asNumber(pick(r, ["matches", "matched"])) ?? (drawn ? (Array.isArray(bet.picks) ? (bet.picks as number[]).filter((p) => drawn.includes(p)).length : 0) : undefined);
  const revealed = useRevealDelay(animKey, outcome);
  const picks = (Array.isArray(bet.picks) ? (bet.picks as number[]) : []) as number[];
  function toggle(n: number) {
    if (playing) return;
    setBet({ picks: picks.includes(n) ? picks.filter((p) => p !== n) : picks.length >= 3 ? picks : [...picks, n] });
  }
  return (
    <div>
      <StageHint>Pick 3 numbers from 1–10. The draw picks 5 — 2 matches pays ×1, 3 matches pays ×6.5.</StageHint>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 6 }}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
          const picked = picks.includes(n);
          const isDrawn = outcome && revealed && drawn?.includes(n);
          return (
            <button
              key={n}
              type="button"
              onClick={() => toggle(n)}
              disabled={playing}
              style={{
                minHeight: 48,
                borderRadius: 10,
                border: `1px solid ${picked ? "var(--gold, var(--color-gold))" : "var(--border-soft, var(--color-line-soft))"}`,
                background: isDrawn ? "rgba(62,217,126,.25)" : picked ? "rgba(242,194,48,.2)" : "var(--bg-odds, rgba(255,246,216,.04))",
                color: "var(--text, var(--color-ice))",
                fontSize: 16,
                fontWeight: 800,
                cursor: "pointer",
              }}
              aria-pressed={picked}
            >
              {n}
            </button>
          );
        })}
      </div>
      <div style={{ fontSize: 13, color: "var(--text-2, var(--color-muted))", marginTop: 10 }}>
        Picked: {picks.length > 0 ? picks.join(", ") : "none yet — pick 3"}
      </div>
      {outcome && revealed && drawn && (
        <p style={{ textAlign: "center", fontSize: 14, fontWeight: 800, marginTop: 10 }}>
          Drawn: {drawn.join(", ")} — {matches ?? 0} match{(matches ?? 0) === 1 ? "" : "es"}
        </p>
      )}
    </div>
  );
}
STAGES["keno"] = KenoStage;
