// Homepage / Games-page tile metadata for the 29 games.
// Tile copy (RTP, min, players, badge, mult line, size) follows the v48
// export LIST where the game existed there; the seven games that were
// crash skins / rooms in v48 (Jet Fly, Car Crash, Rocket Shooter, Penalty,
// Fruit Ninja, Candy Crush, Tetris) take the matching room values.
// Covers are GENERATED SVG scenes in /public/covers (scripts/gen-covers.mjs)
// — original Sapphire Court art, one per game, TEXT files so they survive
// the GitHub MCP snapshot push. No binary covers: the old jpg/png/webp
// covers never reached the repo and rendered broken-image icons live.

import { ALL_GAMES, GameDef } from "./games";

export interface TileMeta {
  cover?: string; // /covers/<slug>.svg — always a generated SVG
  rtp: string;
  min: string;
  players: number;
  size: "hero" | "wide" | "tall" | "cell";
  badge: "hot" | "new" | "live" | null;
  mult: string;
  tag: string; // filter category: crash | slots | table | arcade | live
  slots?: boolean; // in the export's "slots" filter (data-cats includes slots)
  hideMobile?: boolean;
  beginner?: boolean;
  top?: string; // artifact TOPW value, shown as the TOP ×n pill
}

const T: Record<string, TileMeta> = {
  "aviator-gold": { cover: "/covers/aviator-gold.svg", rtp: "97.0%", min: "GH₵ 1", players: 6745, size: "wide", badge: "hot", mult: "Crash · playable", tag: "crash" },
  "jet-fly": { cover: "/covers/jet-fly.svg", rtp: "97.0%", min: "GH₵ 1", players: 5120, size: "wide", badge: "hot", mult: "Crash · playable", tag: "crash" },
  "car-crash": { cover: "/covers/car-crash.svg", rtp: "97.0%", min: "GH₵ 1", players: 4380, size: "wide", badge: "hot", mult: "Crash · playable", tag: "crash" },
  "rocket-shooter": { cover: "/covers/rocket-shooter.svg", rtp: "97.0%", min: "GH₵ 1", players: 5108, size: "hero", badge: "hot", mult: "Skill · up to ×4", tag: "arcade" },
  "penalty-shoot-out": { cover: "/covers/penalty-shoot-out.svg", rtp: "97.2%", min: "GH₵ 1", players: 3210, size: "wide", badge: "new", mult: "Top rung ×12.5", tag: "arcade" },
  mines: { cover: "/covers/mines.svg", rtp: "97.5%", min: "GH₵ 1", players: 2210, size: "cell", badge: "new", mult: "Top prize ×5,000", tag: "arcade" },
  plinko: { cover: "/covers/plinko.svg", rtp: "99.0%", min: "GH₵ 1", players: 1950, size: "cell", badge: "new", mult: "Edges ×29 · playable", tag: "arcade" },
  "coin-flip": { cover: "/covers/coin-flip.svg", rtp: "100%", min: "GH₵ 1", players: 2874, size: "cell", badge: "new", mult: "Pays ×2 · playable", tag: "arcade", beginner: true, top: "×2" },
  "dice-roll": { cover: "/covers/dice-roll.svg", rtp: "97.2%", min: "GH₵ 1", players: 1932, size: "cell", badge: "new", mult: "Exactly 7 pays ×5", tag: "arcade", beginner: true, top: "×5" },
  "lucky-wheel": { cover: "/covers/lucky-wheel.svg", rtp: "95.8%", min: "GH₵ 1", players: 2417, size: "cell", badge: "new", mult: "Top prize ×4 · playable", tag: "arcade", beginner: true, top: "×4" },
  "hi-lo": { cover: "/covers/hi-lo.svg", rtp: "95%", min: "GH₵ 1", players: 1311, size: "cell", badge: "new", mult: "Chain ×1.9 a card", tag: "arcade", beginner: true, top: "×1.9" },
  "rock-paper-scissors": { cover: "/covers/rock-paper-scissors.svg", rtp: "95%", min: "GH₵ 1", players: 1448, size: "cell", badge: "new", mult: "Win the throw ×2", tag: "arcade", beginner: true, top: "×2" },
  limbo: { cover: "/covers/limbo.svg", rtp: "95%", min: "GH₵ 1", players: 1585, size: "cell", badge: "new", mult: "Climb to ×19.4", tag: "arcade", beginner: true, top: "×19.4" },
  "red-or-black": { cover: "/covers/red-or-black.svg", rtp: "95%", min: "GH₵ 1", players: 1722, size: "cell", badge: "new", mult: "Chain doubles to ×8", tag: "arcade", beginner: true, top: "×8" },
  war: { cover: "/covers/war.svg", rtp: "95%", min: "GH₵ 1", players: 1859, size: "cell", badge: "new", mult: "Higher card ×2", tag: "arcade", beginner: true, top: "×2" },
  "pick-a-box": { cover: "/covers/pick-a-box.svg", rtp: "95%", min: "GH₵ 1", players: 1996, size: "cell", badge: "new", mult: "Find the gold ×1.8", tag: "arcade", beginner: true, top: "×1.8" },
  "mini-roulette": { cover: "/covers/mini-roulette.svg", rtp: "95%", min: "GH₵ 1", players: 2681, size: "cell", badge: "new", mult: "Green zero ×36", tag: "table", beginner: true, top: "×36" },
  "texas-poker-room": { cover: "/covers/texas-poker-room.svg", rtp: "97.8%", min: "GH₵ 10", players: 1187, size: "tall", badge: null, mult: "Best hand wins · playable", tag: "table" },
  "spin-da-bottle": { cover: "/covers/spin-da-bottle.svg", rtp: "96.8%", min: "GH₵ 1", players: 764, size: "hero", badge: "new", mult: "Pays ×2 · playable", tag: "arcade" },
  "blackjack-vip": { cover: "/covers/blackjack-vip.svg", rtp: "99.4%", min: "GH₵ 5", players: 932, size: "cell", badge: "live", mult: "Blackjack pays 3:2", tag: "live" },
  "royale-roulette": { cover: "/covers/royale-roulette.svg", rtp: "97.3%", min: "GH₵ 2", players: 1874, size: "cell", badge: "live", mult: "Straight-up ×36", tag: "live", hideMobile: true },
  "fruit-ninja": { cover: "/covers/fruit-ninja.svg", rtp: "95%", min: "5 coins", players: 2640, size: "cell", badge: "new", mult: "Score 400 · ×4", tag: "arcade", beginner: true },
  "candy-crush": { cover: "/covers/candy-crush.svg", rtp: "95%", min: "5 coins", players: 2510, size: "cell", badge: "new", mult: "500 pts ×1 · 1500 ×3", tag: "arcade", slots: true, beginner: true },
  tetris: { cover: "/covers/tetris.svg", rtp: "95%", min: "5 coins", players: 2380, size: "cell", badge: "new", mult: "Clear lines · ×3", tag: "arcade", beginner: true },
  "whack-a-mole": { cover: "/covers/whack-a-mole.svg", rtp: "95%", min: "5 coins", players: 2407, size: "cell", badge: "new", mult: "Golden moles · up to ×2", tag: "arcade", beginner: true },
  "memory-match": { cover: "/covers/memory-match.svg", rtp: "95%", min: "5 coins", players: 2270, size: "cell", badge: "new", mult: "Clear in ≤5 · ×2", tag: "arcade", beginner: true, top: "×2" },
  "scratch-card": { cover: "/covers/scratch-card.svg", rtp: "95%", min: "5 coins", players: 2544, size: "cell", badge: "new", mult: "Match 3 · up to ×10", tag: "arcade", slots: true, beginner: true, top: "×10" },
  keno: { cover: "/covers/keno.svg", rtp: "95%", min: "5 coins", players: 2133, size: "cell", badge: "new", mult: "Match 3 · ×6.5", tag: "arcade", beginner: true, top: "×6.5" },
  trivia: { cover: "/covers/trivia.svg", rtp: "Skill", min: "5 coins", players: 3120, size: "cell", badge: "new", mult: "10/10 pays 25 coins", tag: "arcade", beginner: true, top: "×5" },
  snake: { cover: "/covers/snake.svg", rtp: "Skill", min: "5 coins", players: 2985, size: "cell", badge: "new", mult: "300+ pts pays 40 coins", tag: "arcade", beginner: true, top: "×8" },
  "2048": { cover: "/covers/2048.svg", rtp: "Skill", min: "5 coins", players: 2740, size: "cell", badge: "new", mult: "Reach 1024 · 50 coins", tag: "arcade", beginner: true, top: "×10" },
  // Round 18 — 15 new games. All badge "new".
  "balloon-burst": { cover: "/covers/balloon-burst.svg", rtp: "97.0%", min: "GH₵ 1", players: 4230, size: "wide", badge: "new", mult: "Crash · playable", tag: "crash" },
  "golden-reels": { cover: "/covers/golden-reels.svg", rtp: "96.5%", min: "GH₵ 1", players: 5100, size: "wide", badge: "new", mult: "777 pays ×20", tag: "arcade", slots: true, beginner: true, top: "×20" },
  baccarat: { cover: "/covers/baccarat.svg", rtp: "98.9%", min: "GH₵ 1", players: 1870, size: "cell", badge: "new", mult: "Tie pays ×9", tag: "table" },
  "three-card-poker": { cover: "/covers/three-card-poker.svg", rtp: "97.5%", min: "GH₵ 1", players: 1240, size: "cell", badge: "new", mult: "Trips pays ×5", tag: "table" },
  "sic-bo": { cover: "/covers/sic-bo.svg", rtp: "97.0%", min: "GH₵ 1", players: 980, size: "cell", badge: "new", mult: "Totals pay to ×6", tag: "table" },
  "tower-climb": { cover: "/covers/tower-climb.svg", rtp: "97.0%", min: "GH₵ 1", players: 3420, size: "cell", badge: "new", mult: "Top of Hard ×10", tag: "arcade" },
  "golden-catch": { cover: "/covers/golden-catch.svg", rtp: "96.0%", min: "GH₵ 1", players: 2760, size: "cell", badge: "new", mult: "Golden koi ×2 a catch", tag: "arcade" },
  "gold-rush-derby": { cover: "/covers/gold-rush-derby.svg", rtp: "96.0%", min: "GH₵ 1", players: 1980, size: "wide", badge: "new", mult: "Winner pays ×4", tag: "arcade" },
  "jacks-or-better": { cover: "/covers/jacks-or-better.svg", rtp: "97.5%", min: "GH₵ 5", players: 1430, size: "cell", badge: "new", mult: "Royal Flush ×10", tag: "table" },
  "bingo-blitz": { cover: "/covers/bingo-blitz.svg", rtp: "95%", min: "5 coins", players: 2890, size: "cell", badge: "new", mult: "Full house ×5", tag: "arcade", beginner: true, top: "×5" },
  "brick-breaker": { cover: "/covers/brick-breaker.svg", rtp: "Skill", min: "5 coins", players: 2310, size: "cell", badge: "new", mult: "Clear the wall ×5", tag: "arcade" },
  "stack-tower": { cover: "/covers/stack-tower.svg", rtp: "Skill", min: "5 coins", players: 2140, size: "cell", badge: "new", mult: "10 blocks ×5", tag: "arcade", beginner: true, top: "×5" },
  "bubble-shooter": { cover: "/covers/bubble-shooter.svg", rtp: "Skill", min: "5 coins", players: 2470, size: "cell", badge: "new", mult: "Clear the board ×5", tag: "arcade" },
  "bullseye-darts": { cover: "/covers/bullseye-darts.svg", rtp: "Skill", min: "5 coins", players: 1760, size: "cell", badge: "new", mult: "100+ points ×5", tag: "arcade", beginner: true, top: "×5" },
  "connect-four": { cover: "/covers/connect-four.svg", rtp: "Skill", min: "5 coins", players: 2650, size: "cell", badge: "new", mult: "Win ×2", tag: "arcade", beginner: true, top: "×2" },
};

export interface TileGame extends GameDef {
  meta: TileMeta;
}

export const TILE_GAMES: TileGame[] = ALL_GAMES.map((g) => ({ ...g, meta: T[g.slug] ?? {
  // Round 17 (games page): a catalogue game with no tile entry yet must
  // still render instead of crashing the page (g.meta.tag access) or
  // vanishing. Plain fallback tile; a real T entry replaces it.
  rtp: "95%", min: g.currency === "coins" ? "5 coins" : "GH₵ 1", players: 0,
  size: "cell", badge: null, mult: "Playable", tag: "arcade",
} }));

// Games-page order = the v48 export's gp-card order (29 games), with the
// two port-only live-table games (Blackjack VIP, Royale Roulette) appended.
// Round 17: any catalogue game NOT in this order is appended after it, in
// catalogue order — the page must show every game in the catalogue, so a
// game added to games.ts can never silently miss the page (the count text
// reads list.length of TILE_GAMES.length, i.e. N of N for whatever N is).
const GAMES_PAGE_ORDER = [
  "car-crash", "jet-fly", "penalty-shoot-out", "rocket-shooter",
  "fruit-ninja", "candy-crush", "tetris", "lucky-wheel", "spin-da-bottle",
  "mines", "plinko", "aviator-gold", "texas-poker-room", "dice-roll",
  "coin-flip", "hi-lo", "rock-paper-scissors", "limbo", "red-or-black",
  "war", "pick-a-box", "keno", "memory-match", "whack-a-mole",
  "scratch-card", "mini-roulette", "trivia", "snake", "2048",
  "blackjack-vip", "royale-roulette",
  // Round 18 — the 15 new games, in catalogue order.
  "balloon-burst", "golden-reels", "baccarat", "three-card-poker",
  "sic-bo", "tower-climb", "golden-catch", "gold-rush-derby",
  "jacks-or-better", "bingo-blitz", "brick-breaker", "stack-tower",
  "bubble-shooter", "bullseye-darts", "connect-four",
];
const orderedSlugs = new Set(GAMES_PAGE_ORDER);
export const GAMES_PAGE_GAMES: TileGame[] = [
  ...GAMES_PAGE_ORDER.map(
    (slug) => TILE_GAMES.find((g) => g.slug === slug)!,
  ).filter(Boolean),
  ...TILE_GAMES.filter((g) => !orderedSlugs.has(g.slug)),
];

export const TOP_PLAYERS: { name: string; amount: number; game: string }[] = [];
// MonarchPlay: no seeded winners. The podium renders only from real GameResult data.

export const LIVE_WINS: { name: string; amount: number; game: string }[] = [];
// MonarchPlay: no seeded wins. The live feed renders only from real GameResult data.
