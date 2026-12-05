"use client";

import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import StakeBar from "@/components/StakeBar";
import {
  BalanceLine,
  ErrorNote,
  ResultBanner,
  fmtAmount,
  settleRound,
  useBalance,
  type RoomProps,
} from "./shared";

/**
 * SkillRoom — real playable mini-games. The game runs in the browser;
 * when it ends the client settles via POST /api/games/settle with the
 * payout from the documented tiers in src/lib/games.ts (the server
 * re-validates against the game's maxMultiplier). Nothing is faked:
 * the score on screen is the score that settles.
 *
 * Games: fruit-ninja, candy-crush, tetris, whack-a-mole, memory-match,
 * snake, 2048, bingo-blitz, brick-breaker, stack-tower, bubble-shooter,
 * bullseye-darts, connect-four, rocket-shooter.
 */

interface SkillGameProps {
  running: boolean;
  onFinish: (score: number, payout: number, detail?: Record<string, unknown>) => void;
  stake: number;
}

interface SkillOutcome {
  score: number;
  payout: number;
  error?: string;
}

const SKILL_GAMES: Record<string, ComponentType<SkillGameProps>> = {};

function multPayout(stake: number, score: number, tiers: [number, number][]): number {
  let m = 0;
  for (const [threshold, mult] of tiers) if (score >= threshold) m = mult;
  return Math.floor(stake * m);
}

export default function SkillRoom({ game, minStake }: RoomProps) {
  const { balance, applyBalance, signedIn } = useBalance();
  const [stake, setStake] = useState(minStake);
  const [running, setRunning] = useState(false);
  const [roundKey, setRoundKey] = useState(0);
  const [outcome, setOutcome] = useState<SkillOutcome | null>(null);
  const [settling, setSettling] = useState(false);
  const settledRef = useRef(false);

  const finish = useCallback(
    async (score: number, payout: number, detail?: Record<string, unknown>) => {
      if (settledRef.current) return;
      settledRef.current = true;
      setRunning(false);
      setSettling(true);
      try {
        const res = await settleRound(game.slug, game.currency, stake, payout, { score, ...(detail ?? {}) });
        applyBalance(res.cash, res.coins);
        setOutcome({ score, payout: res.payout });
      } catch (e) {
        setOutcome({ score, payout: 0, error: e instanceof Error ? e.message : "Settle failed" });
      } finally {
        setSettling(false);
      }
    },
    [game.slug, game.currency, stake, applyBalance],
  );

  function start() {
    settledRef.current = false;
    setOutcome(null);
    setRoundKey((k) => k + 1);
    setRunning(true);
  }

  const Game = SKILL_GAMES[game.slug];
  const currency = game.currency;

  return (
    <div>
      <div
        style={{
          minHeight: 280,
          borderRadius: 14,
          border: "1px solid var(--border-soft, var(--color-line-soft))",
          background: "linear-gradient(180deg, var(--bg-odds, rgba(255,246,216,.04)), var(--bg-card-2, rgba(255,246,216,.01)))",
          padding: 16,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <BalanceLine balance={balance} currency={currency} signedIn={signedIn} />
          <span style={{ fontSize: 13, color: "var(--text-2, var(--color-muted))", fontWeight: 700 }}>
            Entry {fmtAmount(stake, currency)}
          </span>
        </div>
        <div style={{ marginTop: 12 }}>
          {Game ? (
            <Game key={roundKey} running={running} onFinish={finish} stake={stake} />
          ) : (
            <p style={{ color: "var(--text-2, var(--color-muted))", textAlign: "center", padding: "40px 0" }}>
              This skill game is not built yet.
            </p>
          )}
        </div>
      </div>

      {settling && <p style={{ marginTop: 10, fontSize: 13, color: "var(--text-2, var(--color-muted))" }}>Settling your round…</p>}
      {outcome && (
        <ResultBanner
          won={outcome.payout > 0}
          multiplier={stake > 0 ? outcome.payout / stake : 0}
          payout={outcome.payout}
          stake={stake}
          currency={currency}
          detail={`Score ${outcome.score}`}
        />
      )}
      <ErrorNote message={outcome?.error ?? null} />

      <StakeBar
        currency={currency}
        stake={stake}
        onStakeChange={setStake}
        balance={balance === null ? null : currency === "coins" ? balance.coins : balance.cash}
        onPlay={start}
        playing={running || settling}
        label={outcome ? "Play again" : "Start game"}
        minStake={minStake}
        signedIn={signedIn}
      />
    </div>
  );
}

/* ---------------- shared skill bits ---------------- */

function useScore() {
  const [score, setScore] = useState(0);
  const ref = useRef(0);
  const add = useCallback((n: number) => {
    ref.current = Math.max(0, ref.current + n);
    setScore(ref.current);
  }, []);
  return { score, add, ref };
}

/** Guard so a game settles exactly once even if two end-conditions fire. */
function useFinishOnce(onFinish: SkillGameProps["onFinish"]) {
  const done = useRef(false);
  return useCallback(
    (score: number, payout: number, detail?: Record<string, unknown>) => {
      if (done.current) return;
      done.current = true;
      onFinish(score, payout, detail);
    },
    [onFinish],
  );
}

function ScoreHud({ score, timeLeft, label }: { score: number; timeLeft?: number; label?: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
      <span style={{ fontSize: 14, fontWeight: 800 }}>
        {label ?? "Score"}: <span style={{ color: "var(--gold-2, var(--color-gold-2))" }}>{score}</span>
      </span>
      {timeLeft !== undefined && (
        <span style={{ fontSize: 14, fontWeight: 800, color: timeLeft <= 5 ? "var(--lose, var(--color-lose))" : "var(--text, var(--color-ice))" }}>
          {timeLeft}s left
        </span>
      )}
    </div>
  );
}

function StartHint({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ textAlign: "center", padding: "48px 12px", color: "var(--text-2, var(--color-muted))", fontSize: 14, lineHeight: 1.7 }}>
      {children}
    </div>
  );
}

const DIRS = { up: "↑", down: "↓", left: "←", right: "→" } as const;

function PadButton({ label, onPress, ariaLabel }: { label: string; onPress: () => void; ariaLabel: string }) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      onClick={onPress}
      style={{
        width: 52,
        height: 44,
        borderRadius: 10,
        border: "1px solid var(--border, var(--color-line-gold))",
        background: "var(--bg-odds, rgba(255,246,216,.06))",
        color: "var(--text, var(--color-ice))",
        fontSize: 18,
        fontWeight: 800,
        cursor: "pointer",
        touchAction: "manipulation",
      }}
    >
      {label}
    </button>
  );
}

/* ---------------- fruit-ninja ---------------- */

const FRUITS = ["🍎", "🍊", "🍉", "🍇", "🍓", "🍌"];
interface Fruit {
  id: number;
  x: number;
  y: number;
  vy: number;
  ch: string;
  bomb: boolean;
}

function FruitNinja({ running, onFinish, stake }: SkillGameProps) {
  const { score, add, ref } = useScore();
  const finishOnce = useFinishOnce(onFinish);
  const [fruits, setFruits] = useState<Fruit[]>([]);
  const [timeLeft, setTimeLeft] = useState(30);
  const [over, setOver] = useState(false);
  const idRef = useRef(0);

  useEffect(() => {
    if (!running || over) return;
    const spawn = setInterval(() => {
      const bomb = Math.random() < 0.1;
      setFruits((prev) => [
        ...prev.slice(-14),
        {
          id: ++idRef.current,
          x: 8 + Math.random() * 76,
          y: 105,
          vy: -(7 + Math.random() * 5),
          ch: bomb ? "💣" : FRUITS[Math.floor(Math.random() * FRUITS.length)],
          bomb,
        },
      ]);
    }, 650);
    const move = setInterval(() => {
      setFruits((prev) =>
        prev
          .map((f) => ({ ...f, y: f.y + f.vy, vy: f.vy + 0.55 }))
          .filter((f) => f.y < 108),
      );
    }, 50);
    const clock = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(clock);
          setOver(true);
          finishOnce(ref.current, multPayout(stake, ref.current, [[400, 4], [800, 8], [1200, 10]]), { game: "fruit-ninja" });
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => {
      clearInterval(spawn);
      clearInterval(move);
      clearInterval(clock);
    };
  }, [running, over, finishOnce, ref, stake]);

  function slice(f: Fruit) {
    if (!running || over) return;
    setFruits((prev) => prev.filter((x) => x.id !== f.id));
    add(f.bomb ? -20 : 10);
  }

  if (!running && !over) {
    return (
      <StartHint>
        Slice the falling fruit — tap each one for 10 points. Avoid the bombs (−20). 30 seconds.
        <br />
        400+ pts ×4 · 800+ ×8 · 1200+ ×10
      </StartHint>
    );
  }
  return (
    <div>
      <ScoreHud score={score} timeLeft={over ? 0 : timeLeft} />
      <div style={{ position: "relative", height: 300, borderRadius: 12, overflow: "hidden", background: "linear-gradient(180deg, #0a1626, #0c2b22)", border: "1px solid var(--border-soft, var(--color-line-soft))" }}>
        {fruits.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => slice(f)}
            aria-label={f.bomb ? "Bomb" : "Fruit"}
            style={{
              position: "absolute",
              left: `${f.x}%`,
              top: `${f.y}%`,
              fontSize: 34,
              background: "none",
              border: "none",
              cursor: "pointer",
              lineHeight: 1,
              transform: "translate(-50%, -50%)",
              touchAction: "manipulation",
            }}
          >
            {f.ch}
          </button>
        ))}
        {over && (
          <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", background: "rgba(7,13,26,.6)", fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 800 }}>
            Time! {score} points
          </div>
        )}
      </div>
    </div>
  );
}
SKILL_GAMES["fruit-ninja"] = FruitNinja;

/* ---------------- candy-crush ---------------- */

const CANDIES = ["🍭", "🍬", "🍩", "🍪", "🍫"];
const CC_ROWS = 6;
const CC_COLS = 6;
function randomCandy(): string {
  return CANDIES[Math.floor(Math.random() * CANDIES.length)];
}
function randomGrid(): string[][] {
  return Array.from({ length: CC_ROWS }, () => Array.from({ length: CC_COLS }, () => randomCandy()));
}

function CandyCrush({ running, onFinish, stake }: SkillGameProps) {
  const { score, add, ref } = useScore();
  const finishOnce = useFinishOnce(onFinish);
  const [grid, setGrid] = useState<string[][]>(() => randomGrid());
  const [timeLeft, setTimeLeft] = useState(45);
  const [over, setOver] = useState(false);

  useEffect(() => {
    if (!running || over) return;
    const clock = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(clock);
          setOver(true);
          finishOnce(ref.current, multPayout(stake, ref.current, [[500, 1], [1000, 2], [1500, 3]]), { game: "candy-crush" });
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(clock);
  }, [running, over, finishOnce, ref, stake]);

  function clickTile(r: number, c: number) {
    if (!running || over) return;
    const target = grid[r][c];
    const seen = new Set<string>();
    const group: [number, number][] = [];
    const stack: [number, number][] = [[r, c]];
    while (stack.length > 0) {
      const [cr, cc] = stack.pop()!;
      const key = `${cr},${cc}`;
      if (seen.has(key) || cr < 0 || cr >= CC_ROWS || cc < 0 || cc >= CC_COLS || grid[cr][cc] !== target) continue;
      seen.add(key);
      group.push([cr, cc]);
      stack.push([cr - 1, cc], [cr + 1, cc], [cr, cc - 1], [cr, cc + 1]);
    }
    if (group.length < 3) return;
    add(group.length * 10);
    setGrid((prev) => {
      const next = prev.map((row) => [...row]);
      const removed = new Set(group.map(([a, b]) => `${a},${b}`));
      for (let cc = 0; cc < CC_COLS; cc++) {
        const col: string[] = [];
        for (let cr = CC_ROWS - 1; cr >= 0; cr--) {
          if (!removed.has(`${cr},${cc}`)) col.unshift(next[cr][cc]);
        }
        while (col.length < CC_ROWS) col.unshift(randomCandy());
        for (let cr = 0; cr < CC_ROWS; cr++) next[cr][cc] = col[cr];
      }
      return next;
    });
  }

  if (!running && !over) {
    return (
      <StartHint>
        Tap a candy to clear its connected group of 3 or more — 10 points per candy. 45 seconds.
        <br />
        500+ pts ×1 · 1000+ ×2 · 1500+ ×3
      </StartHint>
    );
  }
  return (
    <div>
      <ScoreHud score={score} timeLeft={over ? 0 : timeLeft} />
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${CC_COLS}, 1fr)`, gap: 5, maxWidth: 320, margin: "0 auto" }}>
        {grid.flatMap((row, r) =>
          row.map((ch, c) => (
            <button
              key={`${r}-${c}`}
              type="button"
              onClick={() => clickTile(r, c)}
              aria-label={`Candy row ${r + 1} column ${c + 1}`}
              style={{
                aspectRatio: "1",
                fontSize: 24,
                borderRadius: 10,
                border: "1px solid var(--border-soft, var(--color-line-soft))",
                background: "var(--bg-odds, rgba(255,246,216,.05))",
                cursor: "pointer",
                touchAction: "manipulation",
              }}
            >
              {ch}
            </button>
          )),
        )}
      </div>
      {over && <p style={{ textAlign: "center", marginTop: 10, fontWeight: 800 }}>Time! {score} points</p>}
    </div>
  );
}
SKILL_GAMES["candy-crush"] = CandyCrush;

/* ---------------- tetris ---------------- */

const TETROMINOES: number[][][] = [
  [[1, 1, 1, 1]],
  [[1, 1], [1, 1]],
  [[0, 1, 0], [1, 1, 1]],
  [[0, 1, 1], [1, 1, 0]],
  [[1, 1, 0], [0, 1, 1]],
  [[1, 0, 0], [1, 1, 1]],
  [[0, 0, 1], [1, 1, 1]],
];
const TETRIS_COLS = 10;
const TETRIS_ROWS = 16;
const TETRIS_COLORS = ["#f2c230", "#8a7cff", "#3ed97e", "#e5322d", "#b06fd6", "#ff8a80", "#5ec8e5"];

function rotateMatrix(m: number[][]): number[][] {
  return m[0].map((_, i) => m.map((row) => row[i]).reverse());
}

function Tetris({ running, onFinish, stake }: SkillGameProps) {
  const { score, add, ref } = useScore();
  const finishOnce = useFinishOnce(onFinish);
  const [board, setBoard] = useState<number[][]>(() => Array.from({ length: TETRIS_ROWS }, () => Array(TETRIS_COLS).fill(0)));
  const [piece, setPiece] = useState<{ shape: number[][]; x: number; y: number; color: number } | null>(null);
  const [timeLeft, setTimeLeft] = useState(60);
  const [over, setOver] = useState(false);
  const stateRef = useRef({ board, piece });
  useEffect(() => { stateRef.current = { board, piece }; });

  const spawnPiece = useCallback(() => {
    const idx = Math.floor(Math.random() * TETROMINOES.length);
    const shape = TETROMINOES[idx];
    const p = { shape, x: Math.floor((TETRIS_COLS - shape[0].length) / 2), y: 0, color: idx + 1 };
    const { board: b } = stateRef.current;
    const collides = shape.some((row, dy) =>
      row.some((v, dx) => v !== 0 && (p.y + dy >= TETRIS_ROWS || b[p.y + dy]?.[p.x + dx] !== 0)),
    );
    if (collides) {
      setOver(true);
      finishOnce(ref.current, multPayout(stake, ref.current, [[800, 1], [1500, 2], [2500, 3]]), { game: "tetris" });
      return;
    }
    setPiece(p);
  }, [finishOnce, ref, stake]);

  const lockPiece = useCallback(
    (p: { shape: number[][]; x: number; y: number; color: number }) => {
      setBoard((prev) => {
        const next = prev.map((row) => [...row]);
        p.shape.forEach((row, dy) => {
          row.forEach((v, dx) => {
            if (v !== 0 && p.y + dy < TETRIS_ROWS) next[p.y + dy][p.x + dx] = p.color;
          });
        });
        let cleared = 0;
        const kept = next.filter((row) => {
          if (row.every((v) => v !== 0)) {
            cleared++;
            return false;
          }
          return true;
        });
        while (kept.length < TETRIS_ROWS) kept.unshift(Array(TETRIS_COLS).fill(0));
        if (cleared > 0) add(cleared * 100);
        return kept;
      });
      setPiece(null);
      spawnPiece();
    },
    [add, spawnPiece],
  );

  const canPlace = useCallback((shape: number[][], x: number, y: number): boolean => {
    const { board: b } = stateRef.current;
    return shape.every((row, dy) =>
      row.every((v, dx) => {
        if (v === 0) return true;
        const nx = x + dx;
        const ny = y + dy;
        return nx >= 0 && nx < TETRIS_COLS && ny < TETRIS_ROWS && (ny < 0 || b[ny][nx] === 0);
      }),
    );
  }, []);

  const move = useCallback(
    (dx: number, dy: number) => {
      const { piece: p } = stateRef.current;
      if (!p || over) return;
      if (canPlace(p.shape, p.x + dx, p.y + dy)) {
        setPiece({ ...p, x: p.x + dx, y: p.y + dy });
      } else if (dy > 0) {
        lockPiece(p);
      }
    },
    [canPlace, lockPiece, over],
  );

  const rotate = useCallback(() => {
    const { piece: p } = stateRef.current;
    if (!p || over) return;
    const rotated = rotateMatrix(p.shape);
    if (canPlace(rotated, p.x, p.y)) setPiece({ ...p, shape: rotated });
  }, [canPlace, over]);

  useEffect(() => {
    if (!running || over) return;
    if (!piece) spawnPiece();
    const drop = setInterval(() => move(0, 1), 650);
    const clock = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(clock);
          setOver(true);
          finishOnce(ref.current, multPayout(stake, ref.current, [[800, 1], [1500, 2], [2500, 3]]), { game: "tetris" });
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => {
      clearInterval(drop);
      clearInterval(clock);
    };
  }, [running, over, piece, move, spawnPiece, finishOnce, ref, stake]);

  useEffect(() => {
    if (!running || over) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") move(-1, 0);
      else if (e.key === "ArrowRight") move(1, 0);
      else if (e.key === "ArrowDown") move(0, 1);
      else if (e.key === "ArrowUp") rotate();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [running, over, move, rotate]);

  const display = board.map((row) => [...row]);
  if (piece) {
    piece.shape.forEach((row, dy) => {
      row.forEach((v, dx) => {
        if (v !== 0 && piece.y + dy >= 0 && piece.y + dy < TETRIS_ROWS) display[piece.y + dy][piece.x + dx] = piece.color;
      });
    });
  }

  if (!running && !over) {
    return (
      <StartHint>
        Clear lines — 100 points each. Arrow keys or the buttons move, rotate and drop. 60 seconds.
        <br />
        800+ pts ×1 · 1500+ ×2 · 2500+ ×3
      </StartHint>
    );
  }
  return (
    <div>
      <ScoreHud score={score} timeLeft={over ? 0 : timeLeft} />
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${TETRIS_COLS}, 1fr)`, gap: 1, maxWidth: 260, margin: "0 auto", background: "var(--bg-page, var(--color-navy))", border: "1px solid var(--border-soft, var(--color-line-soft))", padding: 2, borderRadius: 8 }}>
        {display.flatMap((row, r) =>
          row.map((v, c) => (
            <div
              key={`${r}-${c}`}
              style={{
                aspectRatio: "1",
                borderRadius: 2,
                background: v === 0 ? "var(--bg-odds, rgba(255,246,216,.04))" : TETRIS_COLORS[(v - 1) % TETRIS_COLORS.length],
              }}
            />
          )),
        )}
      </div>
      <div style={{ display: "flex", justifyContent: "center", gap: 8, marginTop: 12 }}>
        <PadButton label={DIRS.left} onPress={() => move(-1, 0)} ariaLabel="Move left" />
        <PadButton label={DIRS.down} onPress={() => move(0, 1)} ariaLabel="Move down" />
        <PadButton label={DIRS.right} onPress={() => move(1, 0)} ariaLabel="Move right" />
        <PadButton label="↻" onPress={rotate} ariaLabel="Rotate" />
      </div>
      {over && <p style={{ textAlign: "center", marginTop: 10, fontWeight: 800 }}>Game over — {score} points</p>}
    </div>
  );
}
SKILL_GAMES["tetris"] = Tetris;

/* ---------------- whack-a-mole ---------------- */

function WhackAMole({ running, onFinish, stake }: SkillGameProps) {
  const { score, add, ref } = useScore();
  const finishOnce = useFinishOnce(onFinish);
  const [active, setActive] = useState(-1);
  const [golden, setGolden] = useState(false);
  const [timeLeft, setTimeLeft] = useState(30);
  const [over, setOver] = useState(false);

  useEffect(() => {
    if (!running || over) return;
    const pop = setInterval(() => {
      setActive(Math.floor(Math.random() * 9));
      setGolden(Math.random() < 0.15);
    }, 650);
    const clock = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(clock);
          setOver(true);
          const s = ref.current;
          finishOnce(s, Math.floor(stake * Math.min(s / 110, 2)), { game: "whack-a-mole" });
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => {
      clearInterval(pop);
      clearInterval(clock);
    };
  }, [running, over, finishOnce, ref, stake]);

  function whack(i: number) {
    if (!running || over || i !== active) return;
    add(golden ? 30 : 10);
    setActive(-1);
  }

  if (!running && !over) {
    return (
      <StartHint>
        Whack the moles — 10 points each, golden moles 30. 30 seconds.
        <br />
        Payout is score ÷ 110, capped ×2
      </StartHint>
    );
  }
  return (
    <div>
      <ScoreHud score={score} timeLeft={over ? 0 : timeLeft} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, maxWidth: 300, margin: "0 auto" }}>
        {Array.from({ length: 9 }, (_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => whack(i)}
            aria-label={i === active ? "Whack the mole" : "Empty hole"}
            style={{
              aspectRatio: "1",
              borderRadius: "50%",
              border: "1px solid var(--border-soft, var(--color-line-soft))",
              background: i === active ? (golden ? "rgba(242,194,48,.35)" : "rgba(62,217,126,.25)") : "var(--bg-odds, rgba(255,246,216,.05))",
              fontSize: 34,
              cursor: "pointer",
            }}
          >
            {i === active ? (golden ? "🌟" : "🐹") : "🕳"}
          </button>
        ))}
      </div>
      {over && <p style={{ textAlign: "center", marginTop: 10, fontWeight: 800 }}>Time! {score} points</p>}
    </div>
  );
}
SKILL_GAMES["whack-a-mole"] = WhackAMole;

/* ---------------- memory-match ---------------- */

const MEMORY_EMOJIS = ["🍎", "🍊", "🍉", "🍇", "🍓", "🍌", "🥝", "🍑"];
function shuffledDeck(): string[] {
  const d = [...MEMORY_EMOJIS, ...MEMORY_EMOJIS];
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}

function MemoryMatch({ running, onFinish, stake }: SkillGameProps) {
  const finishOnce = useFinishOnce(onFinish);
  const [deck] = useState<string[]>(() => shuffledDeck());
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [attempts, setAttempts] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [over, setOver] = useState(false);
  const lockRef = useRef(false);

  function flip(i: number) {
    if (!running || over || lockRef.current || flipped.includes(i) || matched.includes(i)) return;
    const next = [...flipped, i];
    setFlipped(next);
    if (next.length === 2) {
      setAttempts((a) => a + 1);
      lockRef.current = true;
      const [a, b] = next;
      if (deck[a] === deck[b]) {
        setTimeout(() => {
          setMatched((prev) => {
            const m = [...prev, a, b];
            if (m.length === 16) {
              setOver(true);
              // "Clear in ≤5 moves ×2": a move here is a missed pair —
              // clearing with 5 or fewer misses wins ×2.
              finishOnce(m.length, mistakes <= 5 ? stake * 2 : 0, { game: "memory-match", attempts: attempts + 1, mistakes });
            }
            return m;
          });
          setFlipped([]);
          lockRef.current = false;
        }, 450);
      } else {
        setTimeout(() => {
          setMistakes((m) => m + 1);
          setFlipped([]);
          lockRef.current = false;
        }, 700);
      }
    }
  }

  if (!running && !over) {
    return (
      <StartHint>
        Find all 8 pairs. Clear the board with 5 or fewer missed pairs to win ×2.
      </StartHint>
    );
  }
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10, fontSize: 14, fontWeight: 800 }}>
        <span>
          Pairs: <span style={{ color: "var(--gold-2, var(--color-gold-2))" }}>{matched.length / 2}/8</span>
        </span>
        <span>
          Misses: {mistakes} / 5 allowed · Attempts: {attempts}
        </span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, maxWidth: 320, margin: "0 auto" }}>
        {deck.map((ch, i) => {
          const faceUp = flipped.includes(i) || matched.includes(i);
          return (
            <button
              key={i}
              type="button"
              onClick={() => flip(i)}
              aria-label={faceUp ? `Card ${ch}` : `Hidden card ${i + 1}`}
              style={{
                aspectRatio: "1",
                fontSize: 28,
                borderRadius: 10,
                border: `1px solid ${matched.includes(i) ? "var(--win, var(--color-win))" : "var(--border, var(--color-line-gold))"}`,
                background: faceUp ? "var(--bg-card, var(--color-steel))" : "var(--accent, var(--color-sapphire))",
                color: faceUp ? "var(--text, var(--color-ice))" : "#fff",
                cursor: "pointer",
              }}
            >
              {faceUp ? ch : "?"}
            </button>
          );
        })}
      </div>
      {over && <p style={{ textAlign: "center", marginTop: 10, fontWeight: 800 }}>Cleared in {attempts} attempts, {mistakes} misses</p>}
    </div>
  );
}
SKILL_GAMES["memory-match"] = MemoryMatch;

/* ---------------- snake ---------------- */

const SNAKE_SIZE = 20;
const SNAKE_CELL = 15;

function Snake({ running, onFinish }: SkillGameProps) {
  const { score, add, ref } = useScore();
  const finishOnce = useFinishOnce(onFinish);
  const [over, setOver] = useState(false);
  const [tick, setTick] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const snakeRef = useRef<{ x: number; y: number }[]>([{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }]);
  const dirRef = useRef({ x: 1, y: 0 });
  const foodRef = useRef({ x: 14, y: 10 });

  const endGame = useCallback(
    (finalScore: number) => {
      setOver(true);
      const payout = finalScore >= 300 ? 40 : finalScore >= 200 ? 20 : finalScore >= 100 ? 10 : 0;
      finishOnce(finalScore, payout, { game: "snake" });
    },
    [finishOnce],
  );

  useEffect(() => {
    if (!running || over) return;
    const step = setInterval(() => {
      const snake = snakeRef.current;
      const head = { x: snake[0].x + dirRef.current.x, y: snake[0].y + dirRef.current.y };
      if (head.x < 0 || head.x >= SNAKE_SIZE || head.y < 0 || head.y >= SNAKE_SIZE || snake.some((s) => s.x === head.x && s.y === head.y)) {
        clearInterval(step);
        endGame(ref.current);
        return;
      }
      snake.unshift(head);
      if (head.x === foodRef.current.x && head.y === foodRef.current.y) {
        add(10);
        let fx = Math.floor(Math.random() * SNAKE_SIZE);
        let fy = Math.floor(Math.random() * SNAKE_SIZE);
        while (snake.some((s) => s.x === fx && s.y === fy)) {
          fx = Math.floor(Math.random() * SNAKE_SIZE);
          fy = Math.floor(Math.random() * SNAKE_SIZE);
        }
        foodRef.current = { x: fx, y: fy };
      } else {
        snake.pop();
      }
      setTick((t) => t + 1);
    }, 130);
    return () => clearInterval(step);
  }, [running, over, add, endGame, ref]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#0a1626";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#f2c230";
    ctx.fillRect(foodRef.current.x * SNAKE_CELL + 2, foodRef.current.y * SNAKE_CELL + 2, SNAKE_CELL - 4, SNAKE_CELL - 4);
    snakeRef.current.forEach((s, i) => {
      ctx.fillStyle = i === 0 ? "#3ed97e" : "#2ea85f";
      ctx.fillRect(s.x * SNAKE_CELL + 1, s.y * SNAKE_CELL + 1, SNAKE_CELL - 2, SNAKE_CELL - 2);
    });
  }, [tick]);

  useEffect(() => {
    if (!running || over) return;
    const onKey = (e: KeyboardEvent) => {
      const d = dirRef.current;
      if (e.key === "ArrowUp" && d.y !== 1) dirRef.current = { x: 0, y: -1 };
      else if (e.key === "ArrowDown" && d.y !== -1) dirRef.current = { x: 0, y: 1 };
      else if (e.key === "ArrowLeft" && d.x !== 1) dirRef.current = { x: -1, y: 0 };
      else if (e.key === "ArrowRight" && d.x !== -1) dirRef.current = { x: 1, y: 0 };
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [running, over]);

  function steer(dx: number, dy: number) {
    const d = dirRef.current;
    if (dx !== 0 && d.x === 0) dirRef.current = { x: dx, y: 0 };
    if (dy !== 0 && d.y === 0) dirRef.current = { x: 0, y: dy };
  }

  if (!running && !over) {
    return (
      <StartHint>
        Eat the gold squares — 10 points each. Don&apos;t hit the walls or yourself.
        <br />
        100+ pts pays 10 coins · 200+ pays 20 · 300+ pays 40
      </StartHint>
    );
  }
  return (
    <div>
      <ScoreHud score={score} label="Points" />
      <div style={{ display: "grid", placeItems: "center" }}>
        <canvas ref={canvasRef} width={SNAKE_SIZE * SNAKE_CELL} height={SNAKE_SIZE * SNAKE_CELL} style={{ borderRadius: 10, border: "1px solid var(--border-soft, var(--color-line-soft))", maxWidth: "100%" }} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 52px)", gap: 6, justifyContent: "center", marginTop: 12 }}>
        <span />
        <PadButton label={DIRS.up} onPress={() => steer(0, -1)} ariaLabel="Up" />
        <span />
        <PadButton label={DIRS.left} onPress={() => steer(-1, 0)} ariaLabel="Left" />
        <PadButton label={DIRS.down} onPress={() => steer(0, 1)} ariaLabel="Down" />
        <PadButton label={DIRS.right} onPress={() => steer(1, 0)} ariaLabel="Right" />
      </div>
      {!over && (
        <button type="button" className="btn-glass apx-btn-secondary" style={{ width: "100%", marginTop: 12 }} onClick={() => endGame(ref.current)}>
          Finish &amp; settle ({score} pts)
        </button>
      )}
      {over && <p style={{ textAlign: "center", marginTop: 10, fontWeight: 800 }}>Game over — {score} points</p>}
    </div>
  );
}
SKILL_GAMES["snake"] = Snake;

/* ---------------- 2048 ---------------- */

function slideRow(row: number[]): { row: number[]; gained: number } {
  const nums = row.filter((v) => v !== 0);
  const out: number[] = [];
  let gained = 0;
  for (let i = 0; i < nums.length; i++) {
    if (nums[i + 1] === nums[i]) {
      out.push(nums[i] * 2);
      gained += nums[i] * 2;
      i++;
    } else {
      out.push(nums[i]);
    }
  }
  while (out.length < 4) out.push(0);
  return { row: out, gained };
}

function addRandomTile(grid: number[]): number[] {
  const empty = grid.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0);
  if (empty.length === 0) return grid;
  const next = [...grid];
  next[empty[Math.floor(Math.random() * empty.length)]] = Math.random() < 0.9 ? 2 : 4;
  return next;
}

function canMove(grid: number[]): boolean {
  if (grid.includes(0)) return true;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const v = grid[r * 4 + c];
      if ((c < 3 && grid[r * 4 + c + 1] === v) || (r < 3 && grid[(r + 1) * 4 + c] === v)) return true;
    }
  }
  return false;
}

function Game2048({ running, onFinish }: SkillGameProps) {
  const { score, add, ref } = useScore();
  const finishOnce = useFinishOnce(onFinish);
  const [grid, setGrid] = useState<number[]>(() => addRandomTile(addRandomTile(Array(16).fill(0))));
  const [over, setOver] = useState(false);
  const maxTile = Math.max(...grid);
  const gridRef = useRef(grid);
  useEffect(() => { gridRef.current = grid; });

  const endGame = useCallback(
    (tile: number, finalScore: number) => {
      setOver(true);
      const payout = tile >= 1024 ? 50 : tile >= 512 ? 20 : tile >= 256 ? 10 : 0;
      finishOnce(finalScore, payout, { game: "2048", maxTile: tile });
    },
    [finishOnce],
  );

  function move(dir: "up" | "down" | "left" | "right") {
    if (!running || over) return;
    const g = gridRef.current;
    let next = [...g];
    let gained = 0;
    const getRows = (): number[][] => [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => g[r * 4 + c]));
    const getCols = (): number[][] => [0, 1, 2, 3].map((c) => [0, 1, 2, 3].map((r) => g[r * 4 + c]));
    if (dir === "left" || dir === "right") {
      getRows().forEach((row, r) => {
        const ordered = dir === "left" ? row : [...row].reverse();
        const { row: slid, gained: g2 } = slideRow(ordered);
        gained += g2;
        const final = dir === "left" ? slid : [...slid].reverse();
        final.forEach((v, c) => {
          next[r * 4 + c] = v;
        });
      });
    } else {
      getCols().forEach((col, c) => {
        const ordered = dir === "up" ? col : [...col].reverse();
        const { row: slid, gained: g2 } = slideRow(ordered);
        gained += g2;
        const final = dir === "up" ? slid : [...slid].reverse();
        final.forEach((v, r) => {
          next[r * 4 + c] = v;
        });
      });
    }
    if (next.every((v, i) => v === g[i])) return;
    if (gained > 0) add(gained);
    next = addRandomTile(next);
    setGrid(next);
    const tile = Math.max(...next);
    if (tile >= 1024) {
      endGame(tile, ref.current + gained);
    } else if (!canMove(next)) {
      endGame(tile, ref.current + gained);
    }
  }

  useEffect(() => {
    if (!running || over) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") move("left");
      else if (e.key === "ArrowRight") move("right");
      else if (e.key === "ArrowUp") move("up");
      else if (e.key === "ArrowDown") move("down");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, over]);

  if (!running && !over) {
    return (
      <StartHint>
        Slide the tiles — equal tiles merge and add to your score. Reach 1024 to win big.
        <br />
        256 pays 10 coins · 512 pays 20 · 1024 pays 50
      </StartHint>
    );
  }
  return (
    <div>
      <ScoreHud score={score} label="Score" />
      <div style={{ fontSize: 13, fontWeight: 800, color: "var(--text-2, var(--color-muted))", marginBottom: 8 }}>Biggest tile: {maxTile}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6, maxWidth: 300, margin: "0 auto" }}>
        {grid.map((v, i) => (
          <div
            key={i}
            style={{
              aspectRatio: "1",
              borderRadius: 8,
              display: "grid",
              placeItems: "center",
              fontWeight: 800,
              fontSize: v >= 128 ? 18 : 22,
              background: v === 0 ? "var(--bg-odds, rgba(255,246,216,.05))" : v >= 512 ? "rgba(242,194,48,.5)" : v >= 64 ? "rgba(242,194,48,.28)" : "var(--accent-soft, rgba(242,194,48,.25))",
              color: "var(--text, var(--color-ice))",
              border: "1px solid var(--border-soft, var(--color-line-soft))",
            }}
          >
            {v === 0 ? "" : v}
          </div>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 52px)", gap: 6, justifyContent: "center", marginTop: 12 }}>
        <span />
        <PadButton label={DIRS.up} onPress={() => move("up")} ariaLabel="Up" />
        <span />
        <PadButton label={DIRS.left} onPress={() => move("left")} ariaLabel="Left" />
        <PadButton label={DIRS.down} onPress={() => move("down")} ariaLabel="Down" />
        <PadButton label={DIRS.right} onPress={() => move("right")} ariaLabel="Right" />
      </div>
      {!over && (
        <button type="button" className="btn-glass apx-btn-secondary" style={{ width: "100%", marginTop: 12 }} onClick={() => endGame(maxTile, ref.current)}>
          Finish &amp; settle (best tile {maxTile})
        </button>
      )}
      {over && <p style={{ textAlign: "center", marginTop: 10, fontWeight: 800 }}>Game over — best tile {maxTile}, {score} points</p>}
    </div>
  );
}
SKILL_GAMES["2048"] = Game2048;

/* ---------------- bingo-blitz ---------------- */

const BINGO_COLS: [string, number, number][] = [
  ["B", 1, 15],
  ["I", 16, 30],
  ["N", 31, 45],
  ["G", 46, 60],
  ["O", 61, 75],
];

function makeBingoCard(): (number | "FREE")[][] {
  return BINGO_COLS.map(([, lo, hi]) => {
    const nums = new Set<number>();
    while (nums.size < 5) nums.add(lo + Math.floor(Math.random() * (hi - lo + 1)));
    return [...nums];
  }).map((col, ci) => col.map((n, ri) => (ci === 2 && ri === 2 ? "FREE" : n)));
}

function countBingoLines(daubed: boolean[][]): number {
  let lines = 0;
  for (let r = 0; r < 5; r++) if (daubed.every((col) => col[r])) lines++;
  for (let c = 0; c < 5; c++) if (daubed[c].every(Boolean)) lines++;
  if ([0, 1, 2, 3, 4].every((i) => daubed[i][i])) lines++;
  if ([0, 1, 2, 3, 4].every((i) => daubed[i][4 - i])) lines++;
  return lines;
}

function BingoBlitz({ running, onFinish, stake }: SkillGameProps) {
  const finishOnce = useFinishOnce(onFinish);
  const [card] = useState<(number | "FREE")[][]>(() => makeBingoCard());
  const [daubed, setDaubed] = useState<boolean[][]>(() =>
    Array.from({ length: 5 }, (_, c) => Array.from({ length: 5 }, (_, r) => c === 2 && r === 2)),
  );
  const [called, setCalled] = useState<number[]>([]);
  const [over, setOver] = useState(false);
  const deckRef = useRef<number[]>([]);
  const daubedRef = useRef(daubed);
  useEffect(() => { daubedRef.current = daubed; });

  const lines = countBingoLines(daubed);

  useEffect(() => {
    if (!running || over) return;
    deckRef.current = Array.from({ length: 75 }, (_, i) => i + 1).sort(() => Math.random() - 0.5);
    const call = setInterval(() => {
      const next = deckRef.current.shift();
      if (next === undefined) {
        clearInterval(call);
        return;
      }
      setCalled((prev) => [...prev, next]);
    }, 2500);
    return () => clearInterval(call);
  }, [running, over]);

  // Full house is decided where the card changes — in daub() — not in
  // an effect: daubed only ever changes here.
  function daub(c: number, r: number) {
    if (!running || over) return;
    const n = card[c][r];
    if (n === "FREE" || !called.includes(n) || daubed[c][r]) return;
    const next = daubed.map((col, ci) => (ci === c ? col.map((v, ri) => (ri === r ? true : v)) : col));
    setDaubed(next);
    if (next.flat().every(Boolean)) {
      setOver(true);
      finishOnce(24, stake * 5, { game: "bingo-blitz", lines: 12 });
    }
  }

  function finishEarly() {
    if (over) return;
    setOver(true);
    const l = countBingoLines(daubedRef.current);
    const payout = l >= 2 ? stake * 3 : l === 1 ? stake * 2 : 0;
    finishOnce(l, payout, { game: "bingo-blitz", lines: l });
  }

  if (!running && !over) {
    return (
      <StartHint>
        Numbers are called every few seconds — tap a called number on your card to daub it.
        <br />
        1 line ×2 · 2 lines ×3 · full house ×5
      </StartHint>
    );
  }
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, fontWeight: 800, marginBottom: 10 }}>
        <span>
          Lines: <span style={{ color: "var(--gold-2, var(--color-gold-2))" }}>{lines}</span>
        </span>
        <span>
          Called: {called.length > 0 ? called[called.length - 1] : "—"} · {called.length} total
        </span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 5, maxWidth: 320, margin: "0 auto" }}>
        {BINGO_COLS.map(([letter]) => (
          <div key={letter} style={{ textAlign: "center", fontFamily: "var(--font-display)", fontWeight: 800, color: "var(--gold-2, var(--color-gold-2))" }}>
            {letter}
          </div>
        ))}
        {Array.from({ length: 5 }, (_, r) =>
          BINGO_COLS.map((_, c) => {
            const n = card[c][r];
            const isDaubed = daubed[c][r];
            const isCalled = n !== "FREE" && called.includes(n);
            return (
              <button
                key={`${c}-${r}`}
                type="button"
                onClick={() => daub(c, r)}
                disabled={!isCalled || isDaubed}
                style={{
                  aspectRatio: "1",
                  borderRadius: 8,
                  border: `1px solid ${isDaubed ? "var(--gold, var(--color-gold))" : "var(--border-soft, var(--color-line-soft))"}`,
                  background: isDaubed ? "rgba(242,194,48,.3)" : isCalled ? "rgba(62,217,126,.18)" : "var(--bg-odds, rgba(255,246,216,.04))",
                  color: "var(--text, var(--color-ice))",
                  fontSize: 15,
                  fontWeight: 800,
                  cursor: isCalled && !isDaubed ? "pointer" : "default",
                }}
              >
                {n === "FREE" ? "★" : n}
              </button>
            );
          }),
        )}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 12, justifyContent: "center" }}>
        {called.slice(-10).map((n) => (
          <span key={n} style={{ padding: "3px 8px", borderRadius: 999, background: "rgba(255,246,216,.07)", fontSize: 12, fontWeight: 700 }}>
            {n}
          </span>
        ))}
      </div>
      {!over && (
        <button type="button" className="btn-glass apx-btn-secondary" style={{ width: "100%", marginTop: 12 }} onClick={finishEarly}>
          Finish &amp; settle ({lines} line{lines === 1 ? "" : "s"})
        </button>
      )}
      {over && <p style={{ textAlign: "center", marginTop: 10, fontWeight: 800 }}>Card done — {lines} lines</p>}
    </div>
  );
}
SKILL_GAMES["bingo-blitz"] = BingoBlitz;

/* ---------------- brick-breaker ---------------- */

const BB_W = 320;
const BB_H = 380;
const BB_COLS = 8;
const BB_ROWS = 5;

function BrickBreaker({ running, onFinish, stake }: SkillGameProps) {
  const finishOnce = useFinishOnce(onFinish);
  const [broken, setBroken] = useState(0);
  const [lives, setLives] = useState(3);
  const [timeLeft, setTimeLeft] = useState(60);
  const [over, setOver] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef({
    paddleX: BB_W / 2 - 30,
    ball: { x: BB_W / 2, y: BB_H - 60, vx: 2.4, vy: -3 },
    bricks: Array.from({ length: BB_ROWS * BB_COLS }, () => true),
  });
  const brokenRef = useRef(0);
  const livesRef = useRef(3);

  const endGame = useCallback(
    (pct: number) => {
      setOver(true);
      const payout = pct >= 100 ? stake * 5 : pct >= 80 ? stake * 3 : pct >= 50 ? stake * 2 : 0;
      finishOnce(Math.round(pct), payout, { game: "brick-breaker", pct: Math.round(pct) });
    },
    [finishOnce, stake],
  );

  useEffect(() => {
    if (!running || over) return;
    let raf = 0;
    const step = () => {
      const s = stateRef.current;
      s.ball.x += s.ball.vx;
      s.ball.y += s.ball.vy;
      if (s.ball.x <= 6 || s.ball.x >= BB_W - 6) s.ball.vx *= -1;
      if (s.ball.y <= 6) s.ball.vy *= -1;
      // paddle
      if (s.ball.y >= BB_H - 34 && s.ball.y <= BB_H - 22 && s.ball.x >= s.paddleX - 6 && s.ball.x <= s.paddleX + 66) {
        s.ball.vy = -Math.abs(s.ball.vy);
        s.ball.vx += (s.ball.x - (s.paddleX + 30)) * 0.04;
      }
      // bricks
      const bw = BB_W / BB_COLS;
      const bh = 18;
      const col = Math.floor(s.ball.x / bw);
      const row = Math.floor((s.ball.y - 30) / (bh + 4));
      if (row >= 0 && row < BB_ROWS && col >= 0 && col < BB_COLS) {
        const idx = row * BB_COLS + col;
        if (s.bricks[idx]) {
          s.bricks[idx] = false;
          s.ball.vy *= -1;
          brokenRef.current += 1;
          setBroken(brokenRef.current);
          const pct = (brokenRef.current / (BB_ROWS * BB_COLS)) * 100;
          if (pct >= 100) {
            endGame(100);
            return;
          }
        }
      }
      // lost ball
      if (s.ball.y > BB_H) {
        livesRef.current -= 1;
        setLives(livesRef.current);
        if (livesRef.current <= 0) {
          endGame((brokenRef.current / (BB_ROWS * BB_COLS)) * 100);
          return;
        }
        s.ball = { x: BB_W / 2, y: BB_H - 60, vx: 2.4, vy: -3 };
      }
      // draw
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (canvas && ctx) {
        ctx.clearRect(0, 0, BB_W, BB_H);
        ctx.fillStyle = "#0a1626";
        ctx.fillRect(0, 0, BB_W, BB_H);
        s.bricks.forEach((alive, i) => {
          if (!alive) return;
          const r = Math.floor(i / BB_COLS);
          const c = i % BB_COLS;
          ctx.fillStyle = ["#f2c230", "#8a7cff", "#3ed97e", "#e5322d", "#b06fd6"][r % 5];
          ctx.fillRect(c * bw + 2, 30 + r * 22, bw - 4, 18);
        });
        ctx.fillStyle = "#FFF6D8";
        ctx.fillRect(s.paddleX, BB_H - 24, 60, 10);
        ctx.beginPath();
        ctx.arc(s.ball.x, s.ball.y, 6, 0, Math.PI * 2);
        ctx.fillStyle = "#f2c230";
        ctx.fill();
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    const clock = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(clock);
          endGame((brokenRef.current / (BB_ROWS * BB_COLS)) * 100);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(clock);
    };
  }, [running, over, endGame]);

  useEffect(() => {
    if (!running || over) return;
    const onKey = (e: KeyboardEvent) => {
      const s = stateRef.current;
      if (e.key === "ArrowLeft") s.paddleX = Math.max(0, s.paddleX - 18);
      else if (e.key === "ArrowRight") s.paddleX = Math.min(BB_W - 60, s.paddleX + 18);
    };
    const onPointer = (e: PointerEvent) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = ((e.clientX - rect.left) / rect.width) * BB_W;
      stateRef.current.paddleX = Math.max(0, Math.min(BB_W - 60, x - 30));
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointermove", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointermove", onPointer);
    };
  }, [running, over]);

  const pct = Math.round((broken / (BB_ROWS * BB_COLS)) * 100);

  if (!running && !over) {
    return (
      <StartHint>
        Bounce the ball with the paddle — move with arrow keys or by dragging. 3 lives, 60 seconds.
        <br />
        Clear 50% ×2 · 80% ×3 · 100% ×5
      </StartHint>
    );
  }
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, fontWeight: 800, marginBottom: 10 }}>
        <span>
          Cleared: <span style={{ color: "var(--gold-2, var(--color-gold-2))" }}>{pct}%</span>
        </span>
        <span>Lives: {"●".repeat(lives)}{"○".repeat(Math.max(0, 3 - lives))}</span>
        <span style={{ color: timeLeft <= 5 ? "var(--lose, var(--color-lose))" : "var(--text, var(--color-ice))" }}>{over ? 0 : timeLeft}s</span>
      </div>
      <div style={{ display: "grid", placeItems: "center" }}>
        <canvas ref={canvasRef} width={BB_W} height={BB_H} style={{ borderRadius: 10, border: "1px solid var(--border-soft, var(--color-line-soft))", maxWidth: "100%" }} />
      </div>
      {over && <p style={{ textAlign: "center", marginTop: 10, fontWeight: 800 }}>Game over — {pct}% of the wall cleared</p>}
    </div>
  );
}
SKILL_GAMES["brick-breaker"] = BrickBreaker;

/* ---------------- stack-tower ---------------- */

interface TowerBlock {
  x: number; // left edge, % of width
  w: number; // width, %
}

function StackTower({ running, onFinish, stake }: SkillGameProps) {
  const finishOnce = useFinishOnce(onFinish);
  const [stack, setStack] = useState<TowerBlock[]>([{ x: 25, w: 50 }]);
  const [mover, setMover] = useState<TowerBlock>({ x: 0, w: 50 });
  const [dir, setDir] = useState(1);
  const [blocks, setBlocks] = useState(0);
  const [over, setOver] = useState(false);
  const stackRef = useRef(stack);
  useEffect(() => { stackRef.current = stack; });
  const blocksRef = useRef(0);

  useEffect(() => {
    if (!running || over) return;
    const id = setInterval(() => {
      setMover((m) => {
        const speed = 2.2 + blocksRef.current * 0.25;
        let nx = m.x + dir * speed;
        if (nx <= 0) {
          nx = 0;
          setDir(1);
        } else if (nx + m.w >= 100) {
          nx = 100 - m.w;
          setDir(-1);
        }
        return { ...m, x: nx };
      });
    }, 40);
    return () => clearInterval(id);
  }, [running, over, dir]);

  function drop() {
    if (!running || over) return;
    const prev = stackRef.current[stackRef.current.length - 1];
    const left = Math.max(prev.x, mover.x);
    const right = Math.min(prev.x + prev.w, mover.x + mover.w);
    if (right <= left) {
      setOver(true);
      const b = blocksRef.current;
      finishOnce(b, Math.floor(stake * Math.min(b * 0.5, 5)), { game: "stack-tower", blocks: b });
      return;
    }
    const block: TowerBlock = { x: left, w: right - left };
    const next = [...stackRef.current, block];
    setStack(next);
    blocksRef.current += 1;
    setBlocks(blocksRef.current);
    if (blocksRef.current >= 10) {
      setOver(true);
      finishOnce(10, stake * 5, { game: "stack-tower", blocks: 10 });
      return;
    }
    setMover({ x: 0, w: block.w });
    setDir(1);
  }

  if (!running && !over) {
    return (
      <StartHint>
        Tap Drop when the moving block lines up with the tower. Each block pays 0.5× — 10 blocks pays ×5.
      </StartHint>
    );
  }
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, fontWeight: 800, marginBottom: 10 }}>
        <span>
          Blocks: <span style={{ color: "var(--gold-2, var(--color-gold-2))" }}>{blocks} / 10</span>
        </span>
        <span>Payout so far: ×{Math.min(blocks * 0.5, 5).toFixed(1)}</span>
      </div>
      <div style={{ position: "relative", height: 300, borderRadius: 12, background: "linear-gradient(180deg, #0a1626, #0c2b22)", border: "1px solid var(--border-soft, var(--color-line-soft))", overflow: "hidden" }}>
        {stack.map((b, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: `${b.x}%`,
              width: `${b.w}%`,
              bottom: i * 24,
              height: 22,
              background: i === 0 ? "#8a7cff" : i % 2 === 0 ? "#f2c230" : "#3ed97e",
              borderRadius: 4,
            }}
          />
        ))}
        {!over && (
          <div
            style={{
              position: "absolute",
              left: `${mover.x}%`,
              width: `${mover.w}%`,
              bottom: stack.length * 24,
              height: 22,
              background: "rgba(242,194,48,.55)",
              border: "1px dashed var(--gold, var(--color-gold))",
              borderRadius: 4,
            }}
          />
        )}
      </div>
      {!over && (
        <button type="button" className="btn-gold apx-btn-primary" style={{ width: "100%", marginTop: 12 }} onClick={drop}>
          Drop block
        </button>
      )}
      {over && <p style={{ textAlign: "center", marginTop: 10, fontWeight: 800 }}>{blocks >= 10 ? "Perfect tower — 10 blocks!" : `Tower fell at ${blocks} block${blocks === 1 ? "" : "s"}`}</p>}
    </div>
  );
}
SKILL_GAMES["stack-tower"] = StackTower;

/* ---------------- bubble-shooter ---------------- */

const BUBBLE_COLORS = ["🔴", "🔵", "🟢", "🟡", "🟣"];
const BUBBLE_ROWS = 6;
const BUBBLE_COLS = 8;

function BubbleShooter({ running, onFinish, stake }: SkillGameProps) {
  const finishOnce = useFinishOnce(onFinish);
  const [board, setBoard] = useState<string[]>(() =>
    Array.from({ length: BUBBLE_ROWS * BUBBLE_COLS }, () => BUBBLE_COLORS[Math.floor(Math.random() * BUBBLE_COLORS.length)]),
  );
  const [popped, setPopped] = useState(0);
  const [timeLeft, setTimeLeft] = useState(45);
  const [over, setOver] = useState(false);
  const poppedRef = useRef(0);

  useEffect(() => {
    if (!running || over) return;
    const clock = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(clock);
          setOver(true);
          const p = poppedRef.current;
          finishOnce(p, p >= BUBBLE_ROWS * BUBBLE_COLS ? stake * 5 : p >= 30 ? stake * 3 : 0, { game: "bubble-shooter", popped: p });
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(clock);
  }, [running, over, finishOnce, stake]);

  function pop(i: number) {
    if (!running || over || board[i] === "") return;
    const next = [...board];
    next[i] = "";
    setBoard(next);
    poppedRef.current += 1;
    setPopped(poppedRef.current);
    if (poppedRef.current >= BUBBLE_ROWS * BUBBLE_COLS) {
      setOver(true);
      finishOnce(poppedRef.current, stake * 5, { game: "bubble-shooter", popped: poppedRef.current });
    }
  }

  if (!running && !over) {
    return (
      <StartHint>
        Tap bubbles to pop them — 45 seconds. Pop 30 for ×3, clear the whole board for ×5.
      </StartHint>
    );
  }
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, fontWeight: 800, marginBottom: 10 }}>
        <span>
          Popped: <span style={{ color: "var(--gold-2, var(--color-gold-2))" }}>{popped} / {BUBBLE_ROWS * BUBBLE_COLS}</span>
        </span>
        <span style={{ color: timeLeft <= 5 ? "var(--lose, var(--color-lose))" : "var(--text, var(--color-ice))" }}>{over ? 0 : timeLeft}s</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${BUBBLE_COLS}, 1fr)`, gap: 4, maxWidth: 340, margin: "0 auto" }}>
        {board.map((b, i) => (
          <button
            key={i}
            type="button"
            onClick={() => pop(i)}
            aria-label={b === "" ? "Popped bubble" : "Bubble"}
            style={{
              aspectRatio: "1",
              fontSize: 22,
              borderRadius: "50%",
              border: "1px solid var(--border-soft, var(--color-line-soft))",
              background: b === "" ? "var(--bg-odds, rgba(255,246,216,.04))" : "var(--bg-odds, rgba(255,246,216,.08))",
              cursor: b === "" ? "default" : "pointer",
              opacity: b === "" ? 0.25 : 1,
            }}
          >
            {b === "" ? "·" : b}
          </button>
        ))}
      </div>
      {over && <p style={{ textAlign: "center", marginTop: 10, fontWeight: 800 }}>Time! {popped} bubbles popped</p>}
    </div>
  );
}
SKILL_GAMES["bubble-shooter"] = BubbleShooter;

/* ---------------- bullseye-darts ---------------- */

function BullseyeDarts({ running, onFinish, stake }: SkillGameProps) {
  const finishOnce = useFinishOnce(onFinish);
  const [angle, setAngle] = useState(0);
  const [throwsLeft, setThrowsLeft] = useState(3);
  const [scores, setScores] = useState<number[]>([]);
  const [over, setOver] = useState(false);
  const scoresRef = useRef<number[]>([]);

  useEffect(() => {
    if (!running || over) return;
    const id = setInterval(() => setAngle((a) => (a + 7) % 360), 60);
    return () => clearInterval(id);
  }, [running, over]);

  function throwDart() {
    if (!running || over || throwsLeft === 0) return;
    // Aim orbits the board; distance from centre pulses with the angle.
    const rad = (angle * Math.PI) / 180;
    const dist = Math.abs(Math.sin(rad)) * 90 + Math.abs(Math.cos(rad * 2)) * 10;
    const pts = Math.max(0, Math.round(50 - dist / 2));
    const next = [...scoresRef.current, pts];
    scoresRef.current = next;
    setScores(next);
    setThrowsLeft((t) => t - 1);
    if (next.length >= 3) {
      setOver(true);
      const total = next.reduce((a, b) => a + b, 0);
      const payout = total >= 100 ? stake * 5 : total >= 70 ? stake * 3 : total >= 40 ? stake * 2 : 0;
      finishOnce(total, payout, { game: "bullseye-darts", throws: next });
    }
  }

  const total = scores.reduce((a, b) => a + b, 0);
  const rad = (angle * Math.PI) / 180;
  const aimX = 50 + Math.sin(rad) * 34;
  const aimY = 50 + Math.cos(rad) * 34;

  if (!running && !over) {
    return (
      <StartHint>
        3 darts. The aim point orbits — throw when it is closest to the bullseye.
        <br />
        40+ pts ×2 · 70+ ×3 · 100+ ×5
      </StartHint>
    );
  }
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, fontWeight: 800, marginBottom: 10 }}>
        <span>
          Darts left: <span style={{ color: "var(--gold-2, var(--color-gold-2))" }}>{throwsLeft}</span>
        </span>
        <span>Total: {total}</span>
      </div>
      <div style={{ display: "grid", placeItems: "center" }}>
        <div style={{ position: "relative", width: 220, height: 220, borderRadius: "50%", background: "radial-gradient(circle, #f2c230 0 12%, #e5322d 12% 30%, #FFF6D8 30% 55%, #141828 55% 100%)", border: "3px solid var(--gold, var(--color-gold))" }}>
          <div style={{ position: "absolute", left: `${aimX}%`, top: `${aimY}%`, transform: "translate(-50%,-50%)", fontSize: 22 }}>🎯</div>
        </div>
      </div>
      <div style={{ display: "flex", gap: 8, justifyContent: "center", marginTop: 12 }}>
        {scores.map((s, i) => (
          <span key={i} style={{ padding: "6px 12px", borderRadius: 999, background: "var(--bg-odds, rgba(255,246,216,.08))", fontSize: 13, fontWeight: 800 }}>
            Dart {i + 1}: {s}
          </span>
        ))}
      </div>
      {!over && (
        <button type="button" className="btn-gold apx-btn-primary" style={{ width: "100%", marginTop: 12 }} onClick={throwDart}>
          Throw dart
        </button>
      )}
      {over && <p style={{ textAlign: "center", marginTop: 10, fontWeight: 800 }}>3 darts thrown — {total} points</p>}
    </div>
  );
}
SKILL_GAMES["bullseye-darts"] = BullseyeDarts;

/* ---------------- connect-four ---------------- */

const CF_COLS = 7;
const CF_ROWS = 6;

function cfWinner(board: number[][]): number {
  const dirs: [number, number][] = [[1, 0], [0, 1], [1, 1], [1, -1]];
  for (let c = 0; c < CF_COLS; c++) {
    for (let r = 0; r < CF_ROWS; r++) {
      const v = board[c][r];
      if (v === 0) continue;
      for (const [dc, dr] of dirs) {
        let n = 1;
        for (let k = 1; k < 4; k++) {
          const nc = c + dc * k;
          const nr = r + dr * k;
          if (nc < 0 || nc >= CF_COLS || nr < 0 || nr >= CF_ROWS || board[nc][nr] !== v) break;
          n++;
        }
        if (n === 4) return v;
      }
    }
  }
  return 0;
}

function cfDrop(board: number[][], col: number, player: number): number[][] | null {
  if (board[col][CF_ROWS - 1] !== 0) return null;
  const next = board.map((c) => [...c]);
  for (let r = 0; r < CF_ROWS; r++) {
    if (next[col][r] === 0) {
      next[col][r] = player;
      return next;
    }
  }
  return null;
}

function ConnectFour({ running, onFinish, stake }: SkillGameProps) {
  const finishOnce = useFinishOnce(onFinish);
  const [board, setBoard] = useState<number[][]>(() => Array.from({ length: CF_COLS }, () => Array(CF_ROWS).fill(0)));
  const [over, setOver] = useState(false);
  const [result, setResult] = useState("");
  const boardRef = useRef(board);
  useEffect(() => { boardRef.current = board; });

  function settleBoard(b: number[][]) {
    const w = cfWinner(b);
    if (w === 1) {
      setOver(true);
      setResult("You win!");
      finishOnce(1, stake * 2, { game: "connect-four", result: "win" });
      return true;
    }
    if (w === 2) {
      setOver(true);
      setResult("House wins.");
      finishOnce(0, 0, { game: "connect-four", result: "loss" });
      return true;
    }
    if (b.flat().every((v) => v !== 0)) {
      setOver(true);
      setResult("Draw.");
      finishOnce(0, stake, { game: "connect-four", result: "draw" });
      return true;
    }
    return false;
  }

  // useCallback, not a plain function: Math.random() is impure and may
  // not run during render — this only ever runs from a setTimeout.
  const houseMove = useCallback((b: number[][]) => {
    // Win if possible, else block the player's win, else random.
    const tryCol = (player: number): number | null => {
      for (let c = 0; c < CF_COLS; c++) {
        const next = cfDrop(b, c, player);
        if (next && cfWinner(next) === player) return c;
      }
      return null;
    };
    const win = tryCol(2);
    const block = tryCol(1);
    const open = Array.from({ length: CF_COLS }, (_, c) => c).filter((c) => b[c][CF_ROWS - 1] === 0);
    const col = win ?? block ?? open[Math.floor(Math.random() * open.length)];
    if (col === undefined) return;
    const next = cfDrop(b, col, 2);
    if (!next) return;
    setBoard(next);
    settleBoard(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function drop(col: number) {
    if (!running || over) return;
    const next = cfDrop(boardRef.current, col, 1);
    if (!next) return;
    setBoard(next);
    if (settleBoard(next)) return;
    setTimeout(() => houseMove(next), 450);
  }

  if (!running && !over) {
    return (
      <StartHint>
        Drop your discs — first to connect four wins. Beat the house for ×2, draw pays ×1.
      </StartHint>
    );
  }
  return (
    <div>
      <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 10, textAlign: "center" }}>
        {over ? result : "Your turn — tap a column"}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${CF_COLS}, 1fr)`, gap: 5, maxWidth: 360, margin: "0 auto" }}>
        {Array.from({ length: CF_COLS }, (_, c) => (
          <button
            key={c}
            type="button"
            onClick={() => drop(c)}
            disabled={!running || over}
            aria-label={`Drop in column ${c + 1}`}
            style={{ background: "none", border: "none", padding: 0, cursor: "pointer" }}
          >
            <div style={{ display: "flex", flexDirection: "column-reverse", gap: 5 }}>
              {board[c].map((v, r) => (
                <div
                  key={r}
                  style={{
                    aspectRatio: "1",
                    borderRadius: "50%",
                    background: v === 1 ? "#e5322d" : v === 2 ? "#f2c230" : "var(--bg-odds, rgba(255,246,216,.08))",
                    border: "1px solid var(--border-soft, var(--color-line-soft))",
                  }}
                />
              ))}
            </div>
          </button>
        ))}
      </div>
      <p style={{ textAlign: "center", color: "var(--text-2, var(--color-muted))", fontSize: 13, marginTop: 10 }}>
        You are red · House is gold
      </p>
    </div>
  );
}
SKILL_GAMES["connect-four"] = ConnectFour;

/* ---------------- rocket-shooter ---------------- */

interface Target {
  id: number;
  x: number;
  y: number;
  vx: number;
}

function RocketShooter({ running, onFinish, stake }: SkillGameProps) {
  const { score, add, ref } = useScore();
  const finishOnce = useFinishOnce(onFinish);
  const [targets, setTargets] = useState<Target[]>([]);
  const [timeLeft, setTimeLeft] = useState(30);
  const [over, setOver] = useState(false);
  const idRef = useRef(0);

  useEffect(() => {
    if (!running || over) return;
    const spawn = setInterval(() => {
      setTargets((prev) => [
        ...prev.slice(-9),
        { id: ++idRef.current, x: -10, y: 10 + Math.random() * 70, vx: 1.2 + Math.random() * 1.6 },
      ]);
    }, 900);
    const move = setInterval(() => {
      setTargets((prev) => prev.map((t) => ({ ...t, x: t.x + t.vx })).filter((t) => t.x < 108));
    }, 50);
    const clock = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(clock);
          setOver(true);
          const g = ref.current;
          const payout = g >= 3 ? stake * 4 : g === 2 ? stake * 3 : g === 1 ? stake * 2 : 0;
          finishOnce(g, payout, { game: "rocket-shooter", goals: g });
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => {
      clearInterval(spawn);
      clearInterval(move);
      clearInterval(clock);
    };
  }, [running, over, finishOnce, ref, stake]);

  function shoot(t: Target) {
    if (!running || over) return;
    setTargets((prev) => prev.filter((x) => x.id !== t.id));
    add(1);
  }

  if (!running && !over) {
    return (
      <StartHint>
        Shoot the rockets as they fly past — each hit is a goal. 30 seconds.
        <br />
        1 goal ×2 · 2 goals ×3 · 3+ goals ×4
      </StartHint>
    );
  }
  return (
    <div>
      <ScoreHud score={score} timeLeft={over ? 0 : timeLeft} label="Goals" />
      <div style={{ position: "relative", height: 260, borderRadius: 12, overflow: "hidden", background: "linear-gradient(180deg, #0a1626, #141828)", border: "1px solid var(--border-soft, var(--color-line-soft))" }}>
        {targets.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => shoot(t)}
            aria-label="Shoot the rocket"
            style={{
              position: "absolute",
              left: `${t.x}%`,
              top: `${t.y}%`,
              fontSize: 30,
              background: "none",
              border: "none",
              cursor: "pointer",
              transform: "translate(-50%, -50%)",
              touchAction: "manipulation",
            }}
          >
            🚀
          </button>
        ))}
        {over && (
          <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", background: "rgba(7,13,26,.6)", fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 800 }}>
            Time! {score} goal{score === 1 ? "" : "s"}
          </div>
        )}
      </div>
    </div>
  );
}
SKILL_GAMES["rocket-shooter"] = RocketShooter;
