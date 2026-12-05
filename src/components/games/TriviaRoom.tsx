"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import StakeBar from "@/components/StakeBar";
import {
  BalanceLine,
  ErrorNote,
  ResultBanner,
  asNumber,
  asString,
  fmtAmount,
  postJson,
  useBalance,
  type RoomProps,
} from "./shared";

/**
 * TriviaRoom — 10 questions, 15s each. Questions come from
 * GET /api/games/trivia/questions and grading happens server-side via
 * POST /api/games/trivia/grade (never /api/games/settle).
 * Payout tiers (games.ts): 7 correct → 10 coins, 9 → 15, 10 → 25.
 */

interface TriviaQuestion {
  id: string;
  question: string;
  options: string[];
}

const PER_QUESTION_SECONDS = 15;

export default function TriviaRoom({ minStake }: RoomProps) {
  const { balance, applyBalance, signedIn } = useBalance();
  const [stake, setStake] = useState(minStake);
  const [questions, setQuestions] = useState<TriviaQuestion[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<{ questionId: string; answer: string }[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState(PER_QUESTION_SECONDS);
  const [grading, setGrading] = useState(false);
  const [result, setResult] = useState<{ score: number; payout: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const answersRef = useRef(answers);
  const indexRef = useRef(index);
  // Refs are for the timer callback only — sync them after render,
  // never during it.
  useEffect(() => { answersRef.current = answers; });
  useEffect(() => { indexRef.current = index; });

  const running = questions !== null && result === null;

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/games/trivia/questions");
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof d.error === "string" ? d.error : `Questions failed (${res.status})`);
      const raw = (Array.isArray(d.questions) ? d.questions : Array.isArray(d.data) ? d.data : []) as Record<string, unknown>[];
      const qs: TriviaQuestion[] = raw.slice(0, 10).map((q, i) => ({
        id: asString(q.id) ?? `q${i}`,
        question: asString(q.question ?? q.text) ?? `Question ${i + 1}`,
        options: (Array.isArray(q.options) ? q.options : Array.isArray(q.choices) ? q.choices : []).filter(
          (o): o is string => typeof o === "string",
        ),
      }));
      if (qs.length === 0) throw new Error("No questions available right now");
      setQuestions(qs);
      setIndex(0);
      setAnswers([]);
      setSelected(null);
      setTimeLeft(PER_QUESTION_SECONDS);
      setResult(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load questions");
    } finally {
      setLoading(false);
    }
  }, []);

  async function grade(finalAnswers: { questionId: string; answer: string }[]) {
    setGrading(true);
    setError(null);
    try {
      const data = await postJson("/api/games/trivia/grade", {
        game: "trivia",
        currency: "coins",
        stake,
        answers: finalAnswers,
      });
      const score = asNumber(data.score) ?? asNumber(data.correct) ?? 0;
      const payout = asNumber(data.payout) ?? 0;
      if (typeof data.cash === "number" || typeof data.coins === "number") {
        applyBalance(typeof data.cash === "number" ? data.cash : undefined, typeof data.coins === "number" ? data.coins : undefined);
      }
      setResult({ score, payout });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Grading failed");
    } finally {
      setGrading(false);
    }
  }

  function answerCurrent(answer: string | null) {
    if (!questions) return;
    const q = questions[indexRef.current];
    const next = [...answersRef.current, { questionId: q.id, answer: answer ?? "" }];
    setAnswers(next);
    if (indexRef.current + 1 >= questions.length) {
      void grade(next);
    } else {
      setIndex(indexRef.current + 1);
      setSelected(null);
      setTimeLeft(PER_QUESTION_SECONDS);
    }
  }

  // Per-question timer.
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          answerCurrent(null);
          return PER_QUESTION_SECONDS;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, index]);

  const q = questions?.[index];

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
        <BalanceLine balance={balance} currency="coins" signedIn={signedIn} />
        {!questions && !loading && (
          <div style={{ textAlign: "center", padding: "48px 12px", color: "var(--text-2, var(--color-muted))", fontSize: 14, lineHeight: 1.7 }}>
            10 questions, 15 seconds each. 7 correct pays 10 coins, 9 pays 15, all 10 pays 25.
          </div>
        )}
        {loading && <p style={{ textAlign: "center", padding: "48px 0", color: "var(--text-2, var(--color-muted))" }}>Loading questions…</p>}
        {questions && q && !result && (
          <div style={{ marginTop: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 800, color: "var(--text-2, var(--color-muted))" }}>
              <span>
                Question {index + 1} of {questions.length}
              </span>
              <span style={{ color: timeLeft <= 5 ? "var(--lose, var(--color-lose))" : "var(--text, var(--color-ice))" }}>{timeLeft}s</span>
            </div>
            <div style={{ height: 6, borderRadius: 999, background: "var(--border-soft, rgba(255,246,216,.1))", marginTop: 8, overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${(timeLeft / PER_QUESTION_SECONDS) * 100}%`, background: "var(--accent, #F2C230)", transition: "width 1s linear" }} />
            </div>
            <h2 style={{ fontSize: 19, lineHeight: 1.45, margin: "18px 0 14px" }}>{q.question}</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {q.options.map((opt, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    setSelected(opt);
                    answerCurrent(opt);
                  }}
                  style={{
                    textAlign: "left",
                    padding: "12px 14px",
                    borderRadius: 12,
                    border: `1px solid ${selected === opt ? "var(--accent, #F2C230)" : "var(--border-soft, var(--color-line-soft))"}`,
                    background: selected === opt ? "var(--accent-soft, rgba(242,194,48,.18))" : "var(--bg-odds, rgba(255,246,216,.04))",
                    color: "var(--text, var(--color-ice))",
                    fontSize: 15,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <span style={{ fontWeight: 800, color: "var(--accent-text, var(--accent, #F2C230))", marginRight: 8 }}>{String.fromCharCode(65 + i)}.</span>
                  {opt}
                </button>
              ))}
            </div>
          </div>
        )}
        {grading && <p style={{ textAlign: "center", padding: "48px 0", color: "var(--text-2, var(--color-muted))" }}>Grading your answers…</p>}
        {result && (
          <div style={{ textAlign: "center", padding: "32px 12px" }}>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 28, fontWeight: 800 }}>
              {result.score} / {questions?.length ?? 10} correct
            </div>
            <p style={{ color: "var(--text-2, var(--color-muted))", marginTop: 8 }}>
              {result.score === 10
                ? "Perfect round!"
                : result.score >= 9
                  ? "Nearly perfect."
                  : result.score >= 7
                    ? "Good round."
                    : "Better luck next time."}
            </p>
          </div>
        )}
      </div>

      {result && (
        <ResultBanner won={result.payout > 0} multiplier={stake > 0 ? result.payout / stake : 0} payout={result.payout} stake={stake} currency="coins" detail={`${result.score} correct`} />
      )}
      <ErrorNote message={error} />
      {/* Helper line lives ABOVE the sticky StakeBar: below it, the line
          scrolled under the bar and only its top half showed. */}
      <p style={{ fontSize: 12, color: "var(--text-3, var(--color-muted-2))", margin: "12px 0 0", textAlign: "center" }}>
        Entry {fmtAmount(stake, "coins")} · {questions ? "answering…" : "press Start trivia to begin"}
      </p>

      <StakeBar
        currency="coins"
        stake={stake}
        onStakeChange={setStake}
        balance={balance?.coins ?? null}
        onPlay={() => {
          if (result) {
            setResult(null);
            setQuestions(null);
            void loadQuestions();
          } else {
            void loadQuestions();
          }
        }}
        playing={loading || grading || running}
        label={result ? "Play again" : questions ? "Restart" : "Start trivia"}
        minStake={minStake}
        signedIn={signedIn}
      />
    </div>
  );
}
