import { randomBytes, randomInt } from "node:crypto";
import { getGame } from "./games";
import { round2 } from "./money";
import { adjustedWinProb } from "./economy";

/**
 * Server-decided game draws. Only games listed in PLAY_GATED_GAMES may
 * settle through POST /api/games/play — the server draws the random
 * outcome, settles the round atomically, and the client animates to the
 * returned outcome. Settling one via /api/games/settle is rejected, so a
 * client cannot bypass the draw (no fishing: every /play call settles,
 * the stake is debited whether the round wins or not).
 * Crash games are NOT here — their HMAC crash point is provably fair and
 * is never adjusted per user. Skill games are NOT here either — their
 * payouts come from src/lib/skill-tiers.ts.
 *
 * Economy: the LIVE factor (cash games only; coins always factor 1) is
 * applied at the DRAW — the win/lose decision is taken at
 * naturalProb x factor (SIM: natural x 2 capped 0.9) and the outcome is
 * then drawn consistently with that decision. A drawn result is never
 * adjusted afterwards.
 */

/** Games whose ONLY settle path is POST /api/games/play (server draw). */
export const PLAY_GATED_GAMES = new Set([
  "coin-flip",
  "dice-roll",
  "lucky-wheel",
  "rock-paper-scissors",
  "war",
  "red-or-black",
  "hi-lo",
  "pick-a-box",
  "mini-roulette",
  "royale-roulette",
  "baccarat",
  "three-card-poker",
  "sic-bo",
  "blackjack-vip",
  "golden-reels",
  "penalty-shoot-out",
  "mines",
  "plinko",
  "limbo",
  "tower-climb",
  "golden-catch",
  "gold-rush-derby",
  "jacks-or-better",
  "texas-poker-room",
  "spin-da-bottle",
  "scratch-card",
  "keno",
]);

export type RouletteBetKind = "straight" | "red" | "black" | "even" | "odd";

export const RED_NUMS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

export function rouletteNaturalProb(betKind: RouletteBetKind): number {
  return betKind === "straight" ? 1 / 37 : 18 / 37;
}

/* ------------------------------------------------------------------ */
/* Randomness + decision helpers (node:crypto throughout)              */
/* ------------------------------------------------------------------ */

/** Uniform float in [0, 1). */
function rand(): number {
  return randomBytes(4).readUInt32BE(0) / 0x100000000;
}

/** Win/lose decision at the economy-adjusted natural probability. */
function decideWin(naturalProb: number, factor: number, sim: boolean): boolean {
  return rand() < adjustedWinProb(naturalProb, factor, sim);
}

function pickWeighted<T>(entries: Array<[T, number]>): T {
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [v, w] of entries) {
    r -= w;
    if (r <= 0) return v;
  }
  return entries[entries.length - 1][0];
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function sampleDistinct(n: number, min: number, max: number): number[] {
  const pool: number[] = [];
  for (let v = min; v <= max; v++) pool.push(v);
  return shuffle(pool).slice(0, n);
}

/* ------------------------------------------------------------------ */
/* Bet validation helpers                                              */
/* ------------------------------------------------------------------ */

function bad(msg: string): Error {
  return new Error(msg);
}

function reqString(bet: Record<string, unknown>, key: string, allowed: string[]): string {
  const v = bet[key];
  if (typeof v !== "string" || !allowed.includes(v)) {
    throw bad(`Invalid bet: "${key}" must be one of ${allowed.join(", ")}`);
  }
  return v;
}

function optString(bet: Record<string, unknown>, key: string, allowed: string[], fallback: string): string {
  const v = bet[key];
  if (v === undefined) return fallback;
  if (typeof v !== "string" || !allowed.includes(v)) {
    throw bad(`Invalid bet: "${key}" must be one of ${allowed.join(", ")}`);
  }
  return v;
}

function reqInt(bet: Record<string, unknown>, key: string, min: number, max: number): number {
  const v = bet[key];
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) {
    throw bad(`Invalid bet: "${key}" must be an integer ${min}–${max}`);
  }
  return v;
}

function optInt(bet: Record<string, unknown>, key: string, min: number, max: number, fallback: number): number {
  const v = bet[key];
  if (v === undefined) return fallback;
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) {
    throw bad(`Invalid bet: "${key}" must be an integer ${min}–${max}`);
  }
  return v;
}

function reqNumber(bet: Record<string, unknown>, key: string, min: number, max: number): number {
  const v = bet[key];
  if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max) {
    throw bad(`Invalid bet: "${key}" must be a number ${min}–${max}`);
  }
  return v;
}

/* ------------------------------------------------------------------ */
/* Cards                                                               */
/* ------------------------------------------------------------------ */

const SUITS = ["♠", "♥", "♦", "♣"] as const;

function rankLabel(r: number): string {
  return r === 14 ? "A" : r === 13 ? "K" : r === 12 ? "Q" : r === 11 ? "J" : String(r);
}

interface Card {
  rank: number; // 2–14 (11 J, 12 Q, 13 K, 14 A)
  suit: string;
  label: string;
}

function card(rank: number, suit: string): Card {
  return { rank, suit, label: `${rankLabel(rank)}${suit}` };
}

function randomCard(): Card {
  return card(randomInt(2, 15), SUITS[randomInt(0, 4)]);
}

/** Build a blackjack hand of card labels summing exactly to `total`
 * (Ace = 11). `blackjack` forces Ace + a 10-value card; `bust`
 * forces 3 cards valued 2–10 only (no Ace, so the total cannot
 * soften). Normal hands use 2–3 cards. */
function buildHand(total: number, opts?: { blackjack?: boolean; bust?: boolean }): string[] {
  const suits = shuffle([...SUITS]);
  const toLabels = (values: number[]): string[] =>
    values.map((v, i) => card(v === 11 ? 14 : v, suits[i % SUITS.length]).label);
  if (opts?.blackjack) {
    // Ace + a 10-value card. Build from ranks directly: randomInt
    // here yields a RANK (10/J/Q/K), and 11 means Jack — not the
    // Ace value 11 used by the summing code below.
    const tenRank = randomInt(10, 14);
    return [card(14, suits[0]).label, card(tenRank, suits[1]).label];
  }
  if (opts?.bust) {
    for (let i = 0; i < 200; i++) {
      const a = randomInt(2, 11);
      const b = randomInt(2, 11);
      const c = total - a - b;
      if (c >= 2 && c <= 10) return toLabels([a, b, c]);
    }
    return toLabels([10, 10, total - 20]);
  }
  const threeCards = total === 21 || rand() < 0.4;
  if (!threeCards) {
    for (let i = 0; i < 200; i++) {
      const a = randomInt(2, 12);
      const b = total - a;
      if (b >= 2 && b <= 11) return toLabels([a, b]);
    }
  }
  for (let i = 0; i < 500; i++) {
    const a = randomInt(2, 12);
    const b = randomInt(2, 12);
    const c = total - a - b;
    if (c >= 2 && c <= 11) return toLabels([a, b, c]);
  }
  // Deterministic fallback (totals 15–21): 5 + 5 + remainder (5–11).
  return toLabels([5, 5, total - 10]);
}

/* Texas 5-card hands, built from fixed rank patterns so the dealt
 * cards always evaluate to the named hand (and the winner matches
 * the outcome). Suits are shuffled with one duplicate, so a flush
 * is impossible. */
const TEXAS_PATTERNS: Record<string, number[]> = {
  "Pair of Kings": [13, 13, 9, 5, 2],
  "Pair of Queens": [12, 12, 9, 5, 2],
  "Two Pair": [10, 10, 7, 7, 3],
  "High Card Ace": [14, 10, 7, 4, 2],
  "High Card Jack": [11, 9, 6, 4, 2],
};

function texasCards(handName: string): string[] {
  const ranks = TEXAS_PATTERNS[handName] ?? [14, 10, 7, 4, 2];
  // Draw from a shuffled full deck so paired ranks get different
  // suits and no card ever repeats within the hand.
  const deck: Card[] = [];
  for (let r = 2; r <= 14; r++) for (const s of SUITS) deck.push(card(r, s));
  const shuffled = shuffle(deck);
  const used = new Set<string>();
  return ranks.map((rank) => {
    const c = shuffled.find((x) => x.rank === rank && !used.has(x.label))!;
    used.add(c.label);
    return c.label;
  });
}

const SCRATCH_SYMBOLS = ["🍒", "⭐", "💎", "🔔", "👑", "7", "🍋"] as const;

/** 9 scratch panels consistent with the tier: a winning tier shows
 * exactly 3 of its symbol (and no other symbol more than twice);
 * a blank shows no symbol 3+ times. */
function buildScratchSymbols(tier: string): string[] {
  const winSymbol = tier === "×10" ? "💎" : tier === "×5" ? "⭐" : tier === "×2" ? "🍒" : null;
  if (winSymbol) {
    const others = shuffle(SCRATCH_SYMBOLS.filter((s) => s !== winSymbol));
    return shuffle([winSymbol, winSymbol, winSymbol, ...others.slice(0, 6)]);
  }
  const pool = shuffle([...SCRATCH_SYMBOLS]);
  return shuffle([...pool.slice(0, 4), ...pool.slice(0, 4), pool[4]]);
}

/* ------------------------------------------------------------------ */
/* Roulette (kept from the v1 scaffold, now economy-adjusted)          */
/* ------------------------------------------------------------------ */

function isWinningPocket(betKind: RouletteBetKind, pick: number, pocket: number): boolean {
  if (betKind === "straight") return pocket === pick;
  if (betKind === "red") return RED_NUMS.has(pocket);
  if (betKind === "black") return pocket !== 0 && !RED_NUMS.has(pocket);
  if (betKind === "even") return pocket !== 0 && pocket % 2 === 0;
  return pocket % 2 === 1; // odd (0 is neither — it loses)
}

function drawPocketFrom(winning: boolean, betKind: RouletteBetKind, pick: number): number {
  for (let i = 0; i < 200; i++) {
    const pocket = randomInt(0, 37);
    if (isWinningPocket(betKind, pick, pocket) === winning) return pocket;
  }
  if (winning) return betKind === "straight" ? pick : betKind === "red" ? 1 : betKind === "black" ? 2 : betKind === "even" ? 2 : 1;
  return betKind === "straight" ? (pick + 1) % 37 : 0;
}

/**
 * Draw a European roulette spin (0–36) at the economy-adjusted win
 * probability. `factor` is the LIVE factor (1 for coins); `sim` applies
 * the SIM x2 boost capped at 0.9.
 */
export function drawRoulette(
  betKind: RouletteBetKind,
  betNumber?: number,
  factor = 1,
  sim = false,
): { number: number; won: boolean; multiplier: number } {
  const pick = betKind === "straight" ? (betNumber ?? 0) : 0;
  const won = decideWin(rouletteNaturalProb(betKind), factor, sim);
  const number = drawPocketFrom(won, betKind, pick);
  const multiplier = won ? (betKind === "straight" ? 36 : 2) : 0;
  return { number, won, multiplier };
}

/* ------------------------------------------------------------------ */
/* Jacks or Better — 5-card hand construction + real evaluation        */
/* ------------------------------------------------------------------ */

function evalJacksHand(cards: Card[]): { name: string; mult: number } {
  const ranks = cards.map((c) => c.rank).sort((a, b) => a - b);
  const flush = cards.every((c) => c.suit === cards[0].suit);
  const distinct = [...new Set(ranks)];
  const straight =
    distinct.length === 5 &&
    (ranks[4] - ranks[0] === 4 || (ranks[0] === 2 && ranks[1] === 3 && ranks[2] === 4 && ranks[3] === 5 && ranks[4] === 14));
  const counts = new Map<number, number>();
  for (const r of ranks) counts.set(r, (counts.get(r) ?? 0) + 1);
  const groups = [...counts.values()].sort((a, b) => b - a);
  const pairRank = [...counts.entries()].find(([, n]) => n === 2)?.[0];

  if (straight && flush && ranks[0] === 10) return { name: "Royal Flush", mult: 10 };
  if (groups[0] === 4) return { name: "Four of a Kind", mult: 5 };
  if (groups[0] === 3 && groups[1] === 2) return { name: "Full House", mult: 3 };
  if (flush) return { name: "Flush", mult: 2 };
  if (straight) return { name: "Straight", mult: 2 };
  if (groups[0] === 3) return { name: "Three of a Kind", mult: 1 };
  if (pairRank !== undefined && pairRank >= 11) return { name: `Pair of ${rankLabel(pairRank)}s`, mult: 1 };
  return { name: "No Pair", mult: 0 };
}

function buildWinningJacksHand(): Card[] {
  const kind = pickWeighted<string>([
    ["pair", 55],
    ["three", 15],
    ["straight", 10],
    ["flush", 8],
    ["full", 7],
    ["four", 4],
    ["royal", 1],
  ]);
  switch (kind) {
    case "royal":
      return [10, 11, 12, 13, 14].map((r) => card(r, "♠"));
    case "four": {
      const r = randomInt(2, 15);
      const kicker = r === 2 ? 5 : 2;
      return [card(r, "♠"), card(r, "♥"), card(r, "♦"), card(r, "♣"), card(kicker, "♠")];
    }
    case "full": {
      const a = randomInt(2, 15);
      let b = randomInt(2, 15);
      while (b === a) b = randomInt(2, 15);
      return [card(a, "♠"), card(a, "♥"), card(a, "♦"), card(b, "♠"), card(b, "♥")];
    }
    case "flush":
      return [2, 5, 7, 9, 12].map((r) => card(r, "♥"));
    case "straight":
      return [card(5, "♠"), card(6, "♥"), card(7, "♦"), card(8, "♣"), card(9, "♠")];
    case "three": {
      const r = randomInt(2, 15);
      const kickers = [2, 5, 9, 12].filter((v) => v !== r).slice(0, 2);
      return [card(r, "♠"), card(r, "♥"), card(r, "♦"), card(kickers[0], "♣"), card(kickers[1], "♠")];
    }
    default: {
      // Pair of Jacks or better + 3 low kickers (never a straight/flush).
      const r = randomInt(11, 15);
      return [card(r, "♠"), card(r, "♥"), card(2, "♦"), card(5, "♣"), card(9, "♠")];
    }
  }
}

function buildLosingJacksHand(): Card[] {
  return [card(2, "♠"), card(5, "♥"), card(7, "♦"), card(9, "♣"), card(13, "♠")];
}

/* ------------------------------------------------------------------ */
/* drawPlay — one server draw per chance game                          */
/* ------------------------------------------------------------------ */

export interface DrawResult {
  won: boolean;
  multiplier: number;
  result: Record<string, unknown>;
}

export interface DrawOpts {
  /** LIVE economy factor (cash games). Coins always use 1. Default 1. */
  factor?: number;
  /** SIM draw: win probability is natural x 2 capped at 0.9. */
  sim?: boolean;
}

type Drawer = (bet: Record<string, unknown>, factor: number, sim: boolean) => { multiplier: number; result: Record<string, unknown> };

const DRAWERS: Record<string, Drawer> = {
  "coin-flip": (bet, factor, sim) => {
    const pick = reqString(bet, "pick", ["heads", "tails"]);
    const won = decideWin(0.5, factor, sim);
    const coin = won ? pick : pick === "heads" ? "tails" : "heads";
    return { multiplier: won ? 2 : 0, result: { pick, coin } };
  },

  "dice-roll": (_bet, factor, sim) => {
    const won = decideWin(1 / 6, factor, sim);
    let d1: number;
    let d2: number;
    if (won) {
      d1 = randomInt(1, 7);
      d2 = 7 - d1;
    } else {
      do {
        d1 = randomInt(1, 7);
        d2 = randomInt(1, 7);
      } while (d1 + d2 === 7);
    }
    return { multiplier: won ? 5 : 0, result: { dice: [d1, d2], total: d1 + d2 } };
  },

  "lucky-wheel": (_bet, factor, sim) => {
    // Segments weighted [x4:1, x2:2, x1:3, blank:2]; natural win 6/8.
    const won = decideWin(6 / 8, factor, sim);
    const segment = won
      ? pickWeighted<string>([["×4", 1], ["×2", 2], ["×1", 3]])
      : "MISS";
    const multiplier = segment === "×4" ? 4 : segment === "×2" ? 2 : segment === "×1" ? 1 : 0;
    return { multiplier, result: { segment } };
  },

  "rock-paper-scissors": (bet, factor, sim) => {
    const playerThrow = reqString(bet, "throw", ["rock", "paper", "scissors"]);
    const beats: Record<string, string> = { rock: "scissors", paper: "rock", scissors: "paper" };
    const losesTo: Record<string, string> = { rock: "paper", paper: "scissors", scissors: "rock" };
    const won = decideWin(1 / 3, factor, sim);
    const houseThrow = won ? beats[playerThrow] : losesTo[playerThrow];
    return { multiplier: won ? 2 : 0, result: { playerThrow, houseThrow } };
  },

  war: (_bet, factor, sim) => {
    const won = decideWin(0.5, factor, sim);
    let playerRank = randomInt(2, 15);
    let dealerRank = randomInt(2, 15);
    if (won) {
      while (playerRank <= dealerRank) {
        playerRank = randomInt(2, 15);
        dealerRank = randomInt(2, 15);
      }
    } else {
      while (dealerRank <= playerRank) {
        playerRank = randomInt(2, 15);
        dealerRank = randomInt(2, 15);
      }
    }
    const playerCard = randomCard();
    const dealerCard = randomCard();
    playerCard.rank = playerRank;
    playerCard.label = `${rankLabel(playerRank)}${playerCard.suit}`;
    dealerCard.rank = dealerRank;
    dealerCard.label = `${rankLabel(dealerRank)}${dealerCard.suit}`;
    return {
      multiplier: won ? 2 : 0,
      result: { playerCard: playerCard.label, dealerCard: dealerCard.label, playerRank, dealerRank },
    };
  },

  "red-or-black": (bet, factor, sim) => {
    const color = reqString(bet, "color", ["red", "black"]);
    const won = decideWin(0.5, factor, sim);
    const drawnColor = won ? color : color === "red" ? "black" : "red";
    const suit = drawnColor === "red" ? (rand() < 0.5 ? "♥" : "♦") : rand() < 0.5 ? "♠" : "♣";
    const rank = randomInt(2, 15);
    return { multiplier: won ? 2 : 0, result: { color, drawnColor, card: `${rankLabel(rank)}${suit}` } };
  },

  "hi-lo": (bet, factor, sim) => {
    const guess = reqString(bet, "guess", ["higher", "lower"]);
    const won = decideWin(0.5, factor, sim);
    let first: number;
    let second: number;
    if (guess === "higher") {
      first = won ? randomInt(2, 14) : randomInt(3, 15);
      second = won ? randomInt(first + 1, 15) : randomInt(2, first);
    } else {
      first = won ? randomInt(3, 15) : randomInt(2, 14);
      second = won ? randomInt(2, first) : randomInt(first + 1, 15);
    }
    return {
      multiplier: won ? 2 : 0,
      result: { guess, firstCard: rankLabel(first), secondCard: rankLabel(second), first, second },
    };
  },

  "pick-a-box": (bet, factor, sim) => {
    const box = reqInt(bet, "box", 0, 4);
    const won = decideWin(1 / 5, factor, sim);
    let goldBox = randomInt(0, 5);
    if (won) goldBox = box;
    else while (goldBox === box) goldBox = randomInt(0, 5);
    return { multiplier: won ? 1.8 : 0, result: { box, goldBox } };
  },

  "mini-roulette": (bet, factor, sim) => drawRouletteBet(bet, factor, sim),
  "royale-roulette": (bet, factor, sim) => drawRouletteBet(bet, factor, sim),

  baccarat: (bet, factor, sim) => {
    const side = reqString(bet, "side", ["player", "banker", "tie"]);
    const natural = side === "tie" ? 0.095 : side === "player" ? 0.446 : 0.458;
    const won = decideWin(natural, factor, sim);
    let playerTotal: number;
    let bankerTotal: number;
    if (won) {
      if (side === "tie") {
        playerTotal = 7;
        bankerTotal = 7;
      } else if (side === "player") {
        playerTotal = 8;
        bankerTotal = 5;
      } else {
        playerTotal = 5;
        bankerTotal = 8;
      }
    } else if (side === "tie") {
      playerTotal = 8;
      bankerTotal = 6;
    } else if (side === "player") {
      playerTotal = 4;
      bankerTotal = 8;
    } else {
      playerTotal = 8;
      bankerTotal = 4;
    }
    return {
      multiplier: won ? (side === "tie" ? 9 : 2) : 0,
      result: { side, playerTotal, bankerTotal },
    };
  },

  "three-card-poker": (bet, factor, sim) => {
    const pairPlus = optString(bet, "bet", ["pair-plus"], "pair-plus");
    void pairPlus;
    const won = decideWin(0.17, factor, sim);
    let cards: Card[];
    if (won && rand() < 1 / 6) {
      const r = randomInt(2, 15);
      cards = [card(r, "♠"), card(r, "♥"), card(r, "♦")];
    } else if (won) {
      const r = randomInt(2, 15);
      let kicker = randomInt(2, 15);
      while (kicker === r) kicker = randomInt(2, 15);
      cards = [card(r, "♠"), card(r, "♥"), card(kicker, "♦")];
    } else {
      const ranks = sampleDistinct(3, 2, 14);
      cards = ranks.map((r, i) => card(r, SUITS[i % 4]));
    }
    const ranks = cards.map((c) => c.rank);
    const trips = ranks[0] === ranks[1] && ranks[1] === ranks[2];
    const pair = !trips && (ranks[0] === ranks[1] || ranks[0] === ranks[2] || ranks[1] === ranks[2]);
    const hand = trips ? "Three of a Kind" : pair ? "Pair" : "High Card";
    return {
      multiplier: trips ? 4 : pair ? 1 : 0,
      result: { bet: "pair-plus", cards: cards.map((c) => c.label), hand },
    };
  },

  "sic-bo": (bet, factor, sim) => {
    const side = reqString(bet, "bet", ["big", "small"]);
    const won = decideWin(0.5, factor, sim);
    const inRange = (dice: number[]) => {
      const total = dice[0] + dice[1] + dice[2];
      const triple = dice[0] === dice[1] && dice[1] === dice[2];
      if (triple) return false;
      return side === "big" ? total >= 11 && total <= 17 : total >= 4 && total <= 10;
    };
    let dice: number[] = [1, 1, 1];
    for (let i = 0; i < 500; i++) {
      dice = [randomInt(1, 7), randomInt(1, 7), randomInt(1, 7)];
      if (inRange(dice) === won) break;
    }
    if (inRange(dice) !== won) {
      // Deterministic fallback (rejection sampling is near-certain, this is belt-and-braces).
      dice = won ? (side === "big" ? [4, 4, 5] : [2, 3, 4]) : side === "big" ? [2, 2, 2] : [6, 6, 6];
    }
    const total = dice[0] + dice[1] + dice[2];
    return { multiplier: won ? 2 : 0, result: { bet: side, dice, total } };
  },

  "blackjack-vip": (_bet, factor, sim) => {
    const won = decideWin(0.42, factor, sim);
    let playerTotal: number;
    let dealerTotal: number;
    let blackjack = false;
    if (won && rand() < 0.1) {
      playerTotal = 21;
      dealerTotal = 17;
      blackjack = true;
    } else if (won) {
      playerTotal = randomInt(19, 21);
      dealerTotal = randomInt(17, playerTotal);
    } else if (rand() < 0.08) {
      // Push — stake back, not a win.
      playerTotal = 18;
      dealerTotal = 18;
    } else if (rand() < 0.5) {
      playerTotal = randomInt(22, 27); // bust
      dealerTotal = randomInt(17, 21);
    } else {
      playerTotal = randomInt(15, 18);
      dealerTotal = randomInt(playerTotal + 1, 22);
    }
    const multiplier = blackjack ? 2.5 : won ? 2 : playerTotal === dealerTotal ? 1 : 0;
    return {
      multiplier,
      result: {
        playerTotal,
        dealerTotal,
        blackjack,
        playerCards: buildHand(playerTotal, { blackjack, bust: playerTotal > 21 }),
        dealerCards: buildHand(dealerTotal, { bust: dealerTotal > 21 }),
      },
    };
  },

  "golden-reels": (_bet, factor, sim) => {
    const symbols = ["🍒", "🍋", "🔔", "⭐", "💎", "👑", "7"];
    const won = decideWin(0.17, factor, sim);
    let reels: string[];
    if (won && rand() < 0.05) {
      reels = ["7", "7", "7"];
    } else if (won) {
      const s = symbols[randomInt(0, symbols.length)];
      const other = symbols.filter((x) => x !== s)[randomInt(0, symbols.length - 1)];
      reels = shuffle([s, s, other]);
    } else {
      reels = shuffle(sampleDistinct(3, 0, symbols.length - 1)).map((i) => symbols[i]);
    }
    const trips7 = reels.every((r) => r === "7");
    const pair = !trips7 && (reels[0] === reels[1] || reels[0] === reels[2] || reels[1] === reels[2]);
    return { multiplier: trips7 ? 20 : pair ? 2 : 0, result: { reels } };
  },

  "penalty-shoot-out": (bet, factor, sim) => {
    const shotsRaw = bet.shots;
    if (!Array.isArray(shotsRaw) || shotsRaw.length !== 5 || shotsRaw.some((s) => typeof s !== "number" || !Number.isInteger(s) || s < 0 || s > 4)) {
      throw bad('Invalid bet: "shots" must be an array of 5 integers 0–4');
    }
    const shots = shotsRaw as number[];
    // Per-shot goal chance 0.5, economy-adjusted (SIM: min(0.5 x 2, 0.9)).
    const goalProb = sim ? Math.min(0.5 * 2, 0.9) : Math.min(0.5 * factor, 1);
    const outcomes = shots.map(() => (rand() < goalProb ? "goal" : "save"));
    const goals = outcomes.filter((o) => o === "goal").length;
    const ladder = [1.56, 2.6, 4.16, 7.28, 12.5];
    const multiplier = goals > 0 ? ladder[goals - 1] : 0;
    return { multiplier, result: { shots, outcomes, goals } };
  },

  mines: (bet, factor, sim) => {
    const cells = optInt(bet, "cells", 4, 36, 25);
    const minesCount = optInt(bet, "mines", 1, cells - 1, 3);
    const minePositions = sampleDistinct(minesCount, 0, cells - 1).sort((a, b) => a - b);
    const mineSet = new Set(minePositions);
    // Win = first reveal is safe; natural P = (cells - mines) / cells.
    const won = decideWin((cells - minesCount) / cells, factor, sim);
    const order = shuffle(Array.from({ length: cells }, (_, i) => i));
    if (won) {
      // Force a safe cell to the front of the reveal order.
      const firstSafe = order.find((i) => !mineSet.has(i));
      if (firstSafe !== undefined && mineSet.has(order[0])) {
        const idx = order.indexOf(firstSafe);
        [order[0], order[idx]] = [order[idx], order[0]];
      }
    } else if (!mineSet.has(order[0])) {
      const firstMine = order.find((i) => mineSet.has(i));
      if (firstMine !== undefined) {
        const idx = order.indexOf(firstMine);
        [order[0], order[idx]] = [order[idx], order[0]];
      }
    }
    let safeCount = 0;
    for (const cell of order) {
      if (mineSet.has(cell)) break;
      safeCount++;
    }
    const multiplier = safeCount === 0 ? 0 : 1 + safeCount;
    return { multiplier, result: { cells, mines: minesCount, minePositions, safeCount } };
  },

  plinko: (bet, factor, sim) => {
    const rows = optInt(bet, "rows", 8, 8, 8); // v1: 8 rows only
    const bins = [29, 9, 4, 2, 1, 2, 4, 9, 29];
    const weights = [1, 8, 28, 56, 70, 56, 28, 8, 1]; // C(8,k)
    // Win = edge-side bin (multiplier > 1); natural P = 1 - 70/256.
    const won = decideWin(1 - 70 / 256, factor, sim);
    let bin: number;
    if (won) {
      const entries = weights.map((w, k) => [k, w] as [number, number]).filter(([k]) => k !== 4);
      bin = pickWeighted(entries);
    } else {
      bin = 4; // centre bin: stake back (x1, not a win)
    }
    return { multiplier: bins[bin], result: { rows, bin } };
  },

  limbo: (bet, factor, sim) => {
    const target = reqNumber(bet, "target", 1, 20);
    const winChance = 0.97 / target;
    const won = decideWin(winChance, factor, sim);
    const roll = won ? rand() * winChance : winChance + rand() * (1 - winChance);
    let rollRounded = round2(roll * 10000) / 10000;
    // Rounding to 4dp can push the displayed multiplier onto the
    // wrong side of the target (a loss reading exactly ×target, or a
    // win reading just under it). Nudge the roll so the displayed
    // rolled multiplier always agrees with the outcome.
    if (won) {
      while (rollRounded > 0 && round2(0.97 / rollRounded) < target) {
        rollRounded = round2((rollRounded - 0.0001) * 10000) / 10000;
      }
    } else {
      while (rollRounded < 1 && round2(0.97 / rollRounded) >= target) {
        rollRounded = round2((rollRounded + 0.0001) * 10000) / 10000;
      }
    }
    return {
      multiplier: won ? round2(target * 0.97) : 0,
      result: { target, roll: rollRounded, rolledMultiplier: rollRounded > 0 ? round2(0.97 / rollRounded) : 0 },
    };
  },

  "tower-climb": (bet, factor, sim) => {
    const step = reqInt(bet, "step", 1, 10);
    // Per-step safe chance 0.8, economy-adjusted (SIM: min(0.8 x 2, 0.9)).
    const safeProb = sim ? Math.min(0.8 * 2, 0.9) : Math.min(0.8 * factor, 1);
    const steps: boolean[] = [];
    let fell = false;
    for (let i = 0; i < step; i++) {
      const safe = rand() < safeProb;
      steps.push(safe);
      if (!safe) {
        fell = true;
        break;
      }
    }
    const multiplier = fell ? 0 : Math.min(round2(Math.pow(1.5, step)), 10);
    return { multiplier, result: { step, steps, reached: fell ? steps.length - 1 : step } };
  },

  "golden-catch": (_bet, factor, sim) => {
    const won = decideWin(0.5, factor, sim);
    let fish: string;
    let multiplier: number;
    if (won) {
      fish = pickWeighted<string>([
        ["Uncommon Minnow", 25],
        ["Rare Carp", 15],
        ["Epic Catfish", 8],
        ["Golden Koi", 2],
      ]);
      multiplier = fish === "Uncommon Minnow" ? 2 : fish === "Rare Carp" ? 4 : fish === "Epic Catfish" ? 7 : 10;
    } else {
      fish = "Common Bluegill";
      multiplier = 1; // stake back, not a win
    }
    return { multiplier, result: { catch: fish } };
  },

  "gold-rush-derby": (bet, factor, sim) => {
    const horse = reqInt(bet, "horse", 0, 3);
    const won = decideWin(1 / 4, factor, sim);
    let winner = randomInt(0, 4);
    if (won) winner = horse;
    else while (winner === horse) winner = randomInt(0, 4);
    return { multiplier: won ? 4 : 0, result: { horse, winner } };
  },

  "jacks-or-better": (bet, _factor, sim) => {
    // hold is accepted (v1 draws a fresh hand; hold is recorded, not applied).
    const hold = bet.hold;
    if (hold !== undefined && (!Array.isArray(hold) || hold.some((h) => typeof h !== "number" || !Number.isInteger(h) || h < 0 || h > 4))) {
      throw bad('Invalid bet: "hold" must be an array of card indices 0–4');
    }
    const won = decideWin(0.21, _factor, sim);
    let cards: Card[];
    let evaluated = { name: "No Pair", mult: 0 };
    for (let attempt = 0; attempt < 10; attempt++) {
      cards = won ? buildWinningJacksHand() : buildLosingJacksHand();
      evaluated = evalJacksHand(cards);
      if (won ? evaluated.mult > 0 : evaluated.mult === 0) break;
    }
    cards = won && evaluated.mult === 0 ? [card(11, "♠"), card(11, "♥"), card(2, "♦"), card(5, "♣"), card(9, "♠")] : cards!;
    evaluated = evalJacksHand(cards);
    return {
      multiplier: evaluated.mult,
      result: { cards: cards.map((c) => c.label), hand: evaluated.name, hold: hold ?? [] },
    };
  },

  "texas-poker-room": (_bet, factor, sim) => {
    const won = decideWin(0.45, factor, sim);
    let outcome: "win" | "draw" | "lose";
    let playerHand: string;
    let houseHand: string;
    if (won) {
      outcome = "win";
      playerHand = "Pair of Kings";
      houseHand = "High Card Ace";
    } else if (rand() < 0.15) {
      outcome = "draw";
      playerHand = "Pair of Queens";
      houseHand = "Pair of Queens";
    } else {
      outcome = "lose";
      playerHand = "High Card Jack";
      houseHand = "Two Pair";
    }
    return {
      multiplier: outcome === "win" ? 2 : outcome === "draw" ? 1 : 0,
      result: { outcome, playerHand, houseHand, playerCards: texasCards(playerHand), dealerCards: texasCards(houseHand) },
    };
  },

  "spin-da-bottle": (_bet, factor, sim) => {
    const won = decideWin(0.5, factor, sim);
    const angle = randomInt(0, 360);
    return { multiplier: won ? 2 : 0, result: { landed: won ? "kiss" : "miss", angle } };
  },

  "scratch-card": (_bet, factor, sim) => {
    // Decide-first: x10 2%, x5 6%, x2 22.5%, blank 69.5%; natural win 30.5%.
    const won = decideWin(0.305, factor, sim);
    let tier: string;
    let multiplier: number;
    if (won) {
      tier = pickWeighted<string>([
        ["×10", 2],
        ["×5", 6],
        ["×2", 22.5],
      ]);
      multiplier = tier === "×10" ? 10 : tier === "×5" ? 5 : 2;
    } else {
      tier = "blank";
      multiplier = 0;
    }
    return { multiplier, result: { tier, symbols: buildScratchSymbols(tier) } };
  },

  keno: (bet, factor, sim) => {
    const picksRaw = bet.picks;
    if (!Array.isArray(picksRaw) || picksRaw.length !== 3 || picksRaw.some((p) => typeof p !== "number" || !Number.isInteger(p) || p < 1 || p > 10) || new Set(picksRaw).size !== 3) {
      throw bad('Invalid bet: "picks" must be 3 distinct integers 1–10');
    }
    const picks = picksRaw as number[];
    // 3 matches: natural C(3,3)C(7,2)/C(10,5) = 21/252.
    const won = decideWin(21 / 252, factor, sim);
    let drawn: number[] = [];
    if (won) {
      const rest = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((n) => !picks.includes(n))).slice(0, 2);
      drawn = shuffle([...picks, ...rest]);
    } else {
      for (let i = 0; i < 200; i++) {
        drawn = sampleDistinct(5, 1, 10);
        if (drawn.filter((n) => picks.includes(n)).length < 3) break;
      }
      if (drawn!.filter((n) => picks.includes(n)).length >= 3) {
        drawn = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((n) => !picks.includes(n))).slice(0, 5);
      }
    }
    const matches = drawn.filter((n) => picks.includes(n)).length;
    const multiplier = matches === 3 ? 6.5 : matches === 2 ? 1 : 0;
    return { multiplier, result: { picks, drawn: drawn.sort((a, b) => a - b), matches } };
  },
};

function drawRouletteBet(bet: Record<string, unknown>, factor: number, sim: boolean): { multiplier: number; result: Record<string, unknown> } {
  const betKind = reqString(bet, "betKind", ["straight", "red", "black", "even", "odd"]) as RouletteBetKind;
  let betNumber: number | undefined;
  if (betKind === "straight") {
    betNumber = reqInt(bet, "pick", 0, 36);
  } else if (bet.pick !== undefined) {
    betNumber = optInt(bet, "pick", 0, 36, 0);
  }
  const drawn = drawRoulette(betKind, betNumber, factor, sim);
  return {
    multiplier: drawn.multiplier,
    result: { betKind, pick: betNumber, number: drawn.number, pocket: drawn.number },
  };
}

/**
 * Server draw for one chance game. `bet` is the game-specific bet
 * (validated here — an invalid bet throws). `opts.factor` is the LIVE
 * economy factor for cash games (coins always draw at factor 1);
 * `opts.sim` draws at the SIM boost (natural x 2, capped 0.9).
 * The returned multiplier is capped by the game's catalogue
 * maxMultiplier; `won` means the round returns more than the stake.
 */
export function drawPlay(game: string, bet: Record<string, unknown>, opts?: DrawOpts): DrawResult {
  const def = getGame(game);
  if (!def) throw bad(`Unknown game: ${game}`);
  if (!PLAY_GATED_GAMES.has(game)) throw bad(`${def.name} is not a server-drawn game`);
  const drawer = DRAWERS[game];
  if (!drawer) throw bad(`${def.name} has no server draw yet`);
  const factor = def.currency === "coins" ? 1 : (opts?.factor ?? 1);
  const sim = opts?.sim ?? false;
  const { multiplier, result } = drawer(bet ?? {}, factor, sim);
  const capped = Math.min(multiplier, def.maxMultiplier);
  return { won: capped > 1, multiplier: capped, result };
}
