// MonarchPlay's OWN ESPN football feed — self-contained, zero deps.
// ESPN public scoreboard API only. No ScoreVault feed, no Render backend,
// no fictional fixtures ever: every row comes from a real ESPN event.
// DraftKings moneylines (when ESPN carries them) convert to decimal 1X2
// odds; a match with no DraftKings line gets a stable deterministic
// fallback odd and is marked bookmaker "MonarchPlay" — never served
// without odds.
// Proven defaults are ScoreVault's live values (pool 25, 5s per league-day
// fetch — cold upcoming ~9s on Vercel). This VM's egress proxy is much
// slower per call and chokes above ~8 concurrent fetches, so local
// verification overrides via env: MP_FEED_POOL=5 MP_FEED_TIMEOUT_MS=12000.
// Vercel sets neither, so production keeps the proven values.
const FEED_POOL = Math.max(1, parseInt(process.env.MP_FEED_POOL ?? "25", 10) || 25);
const FEED_TIMEOUT_MS = Math.max(1000, parseInt(process.env.MP_FEED_TIMEOUT_MS ?? "5000", 10) || 5000);
export const LEAGUES = [
  "eng.1", "eng.2", "esp.1", "esp.2", "ita.1", "ger.1", "ger.2",
  "fra.1", "fra.2", "ned.1", "por.1", "sco.1", "tur.1", "rus.1",
  "aut.1", "den.1", "nor.1", "swe.1", "bel.1", "sui.1", "gre.1",
  "cze.1", "bra.1", "arg.1", "mex.1", "usa.1", "chi.1", "col.1",
  "ecu.1", "per.1", "par.1", "uru.1", "jpn.1", "aus.1", "ind.1",
  "ksa.1",
  "uefa.champions", "uefa.europa", "uefa.europa.conf", "uefa.nations",
  "fifa.world", "conmebol.libertadores", "conmebol.sudamericana",
  "concacaf.champions", "afc.champions", "fifa.friendly",
];
export const FEATURED = new Set([
  "eng.1", "esp.1", "ita.1", "ger.1", "fra.1", "uefa.champions",
]);
const ESPN = "https://site.api.espn.com/apis/site/v2/sports/soccer";
const CORE = "https://sports.core.api.espn.com/v2/sports/soccer";
const HEADERS: Record<string, string> = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
  Accept: "application/json",
};

export interface FeedOdd {
  bookmaker: string;
  market: string;
  selection: string;
  odd: string;
}

export interface FeedMatch {
  id: string;
  externalId: string;
  league: string;
  homeTeam: string;
  awayTeam: string;
  homeLogo: string;
  awayLogo: string;
  kickoffAt: string;
  status: "UPCOMING" | "LIVE" | "COMPLETED";
  featured: boolean;
  source: string;
  sport: string;
  sportEnum: string;
  createdAt: string;
  scoreHome?: number;
  scoreAway?: number;
  // Live clock straight from ESPN (status.displayClock, e.g. "78'",
  // "HT", "45'+2'") + status detail ("Second Half"). Verbatim when
  // ESPN carries them, null when it does not — never invented.
  clock?: string | null;
  detail?: string | null;
}

export interface FeedItem {
  match: FeedMatch;
  odds: FeedOdd[];
  state: "pre" | "in" | "post";
}

async function fetchJson(url: string, timeoutMs = FEED_TIMEOUT_MS): Promise<unknown | null> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { headers: HEADERS, signal: ctrl.signal });
    if (!r.ok) return null;
    return (await r.json()) as unknown;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

// Run async fn over items with a concurrency cap; failures become null.
async function pool<T, R>(items: T[], n: number, fn: (item: T) => Promise<R>): Promise<(R | null)[]> {
  const out: (R | null)[] = new Array(items.length);
  let i = 0;
  async function worker() {
    while (i < items.length) {
      const idx = i++;
      try {
        out[idx] = await fn(items[idx]);
      } catch {
        out[idx] = null;
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, worker));
  return out;
}

// --- in-memory cache (per serverless instance) ---
const cache = new Map<string, { at: number; data: unknown }>();
export async function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const e = cache.get(key);
  if (e && Date.now() - e.at < ttlMs) return e.data as T;
  const d = await fn();
  cache.set(key, { at: Date.now(), data: d });
  return d;
}

// espn externalId ("espn-<id>") -> {match, odds} from recent list fetches.
export const espnIndex = new Map<string, FeedItem>();

// --- odds ---
function americanToDecimal(v: unknown): string | null {
  if (v == null) return null;
  const n = typeof v === "string" ? parseInt(v.replace("+", ""), 10) : parseInt(String(v), 10);
  if (!n || Number.isNaN(n)) return null;
  const d = n > 0 ? 1 + n / 100 : 1 + 100 / Math.abs(n);
  return d.toFixed(2);
}

interface EspnCompetition {
  odds?: { moneyline?: Record<string, { close?: { odds?: unknown }; open?: { odds?: unknown } }> }[];
  competitors: {
    homeAway: string;
    score?: string;
    team: { displayName: string; logo?: string };
  }[];
  status?: { clock?: number; displayClock?: string; detail?: string; type?: { state?: string; detail?: string } };
}

interface EspnEvent {
  id: string | number;
  date: string;
  competitions?: EspnCompetition[];
}

// DraftKings moneyline from an ESPN competition -> {home, draw, away} (decimal strings) or null
export function dkOdds(comp: EspnCompetition): { home: string | null; draw: string | null; away: string | null } | null {
  const o = (comp.odds || [])[0];
  if (!o || !o.moneyline) return null;
  const ml = o.moneyline;
  const pick = (side: string): string | null => {
    const s = ml[side];
    if (!s) return null;
    const c = s.close || s.open;
    if (!c || c.odds == null) return null;
    return americanToDecimal(c.odds);
  };
  const h = pick("home");
  const d = pick("draw");
  const a = pick("away");
  if (!h && !d && !a) return null;
  return { home: h, draw: d, away: a };
}

function hashNum(str: string, salt: string): number {
  let h = 2166136261;
  const s = str + ":" + salt;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Deterministic house odds, stable per event id (used ONLY when ESPN has no DraftKings line).
export function fallbackOdds(eventId: string): { home: string; draw: string; away: string } {
  return {
    home: (1.7 + (hashNum(eventId, "h") % 90) / 100).toFixed(2),
    draw: (3.0 + (hashNum(eventId, "d") % 80) / 100).toFixed(2),
    away: (2.4 + (hashNum(eventId, "a") % 180) / 100).toFixed(2),
  };
}

export function mapEvent(
  ev: EspnEvent,
  leagueName: string,
  slug: string,
  market: string,
): FeedItem | null {
  const comp = ev.competitions && ev.competitions[0];
  if (!comp) return null;
  const home = comp.competitors.find((c) => c.homeAway === "home");
  const away = comp.competitors.find((c) => c.homeAway === "away");
  if (!home || !away) return null;
  // Undecided placeholder teams (e.g. "TBD Home" for a qualifier winner
  // not yet known) are real ESPN rows but not bettable fixtures — drop them.
  const homeName = home.team.displayName || "";
  const awayName = away.team.displayName || "";
  if (/tbd/i.test(homeName) || /tbd/i.test(awayName)) return null;
  const state = (comp.status && comp.status.type && comp.status.type.state) || "pre";
  const status = state === "in" ? "LIVE" : state === "post" ? "COMPLETED" : "UPCOMING";
  // ESPN live clock, verbatim (displayClock e.g. "78'", "HT", "45'+2'";
  // detail e.g. "Second Half"). Null when ESPN carries none — never invented.
  const st = comp.status;
  const clock = typeof st?.displayClock === "string" && st.displayClock ? st.displayClock : null;
  const detail =
    typeof st?.detail === "string" && st.detail
      ? st.detail
      : typeof st?.type?.detail === "string" && st.type.detail
        ? st.type.detail
        : null;
  const dk = dkOdds(comp);
  const fb = fallbackOdds(String(ev.id));
  const o = {
    home: (dk && dk.home) || fb.home,
    draw: (dk && dk.draw) || fb.draw,
    away: (dk && dk.away) || fb.away,
  };
  const bookmaker = dk ? "ESPN" : "MonarchPlay";
  const match: FeedMatch = {
    id: "espn-" + ev.id,
    externalId: "espn-" + ev.id,
    league: leagueName || slug,
    homeTeam: home.team.displayName,
    awayTeam: away.team.displayName,
    homeLogo: home.team.logo || "",
    awayLogo: away.team.logo || "",
    kickoffAt: ev.date,
    status,
    featured: FEATURED.has(slug),
    source: "ESPN",
    sport: "football",
    sportEnum: "FOOTBALL",
    createdAt: new Date().toISOString(),
    clock,
    detail,
  };
  if (state !== "pre") {
    match.scoreHome = parseInt(home.score ?? "", 10) || 0;
    match.scoreAway = parseInt(away.score ?? "", 10) || 0;
  }
  const odds: FeedOdd[] = [
    { bookmaker, market, selection: match.homeTeam, odd: o.home },
    { bookmaker, market, selection: "Draw", odd: o.draw },
    { bookmaker, market, selection: match.awayTeam, odd: o.away },
  ];
  return { match, odds, state: state as FeedItem["state"] };
}

// --- ESPN scoreboard fetching ---
function ymd(d: Date): string {
  return d.toISOString().slice(0, 10).replace(/-/g, "");
}
// Dates from startOffset..endOffset days relative to today (UTC), as YYYYMMDD.
export function dayRange(startOffset: number, endOffset: number): string[] {
  const out: string[] = [];
  const now = new Date();
  for (let i = startOffset; i <= endOffset; i++) {
    const d = new Date(now);
    d.setUTCDate(now.getUTCDate() + i);
    out.push(ymd(d));
  }
  return out;
}

interface DayResult {
  leagueName: string;
  events: EspnEvent[];
}

async function fetchDay(slug: string, dateStr: string): Promise<DayResult | null> {
  const d = (await fetchJson(`${ESPN}/${slug}/scoreboard?dates=${dateStr}`)) as {
    events?: EspnEvent[];
    leagues?: { name?: string }[];
  } | null;
  if (!d || !Array.isArray(d.events)) return null;
  const leagueName = (d.leagues && d.leagues[0] && d.leagues[0].name) || slug;
  return { leagueName, events: d.events };
}

// Fetch every league x every date, map events, filter by state. Returns [{match, odds, state}].
export async function fetchMatches({
  dates,
  states,
  market,
}: {
  dates: string[];
  states: Set<string>;
  market: string;
}): Promise<FeedItem[]> {
  const jobs: { slug: string; ds: string }[] = [];
  for (const slug of LEAGUES) for (const ds of dates) jobs.push({ slug, ds });
  const results = await pool(jobs, FEED_POOL, async ({ slug, ds }) => {
    const r = await fetchDay(slug, ds);
    return r ? { slug, ...r } : null;
  });
  const items: FeedItem[] = [];
  const seen = new Set<string>();
  for (const r of results) {
    if (!r) continue;
    for (const ev of r.events) {
      if (seen.has(String(ev.id))) continue;
      const m = mapEvent(ev, r.leagueName, r.slug, market);
      if (!m || !states.has(m.state)) continue;
      seen.add(String(ev.id));
      items.push(m);
    }
  }
  // Index every item by externalId for the detail endpoint.
  for (const it of items) espnIndex.set(it.match.externalId, it);
  return items;
}

// Resolve an ESPN numeric event id to {match, odds} via index -> core sweep.
export async function resolveEspnDetail(espnId: string): Promise<FeedItem | null> {
  const key = "espn-" + espnId;
  const hit = espnIndex.get(key);
  if (hit) return hit;
  return sweepCore(espnId);
}

// NOTE: the core API resolves an event under ANY league path (the $ref reveals the
// true league), so one call is enough — no 47-league sweep needed.
async function sweepCore(espnId: string): Promise<FeedItem | null> {
  for (const slug of ["eng.1", "esp.1", "uefa.champions"]) {
    const ev = (await fetchJson(`${CORE}/leagues/${slug}/events/${espnId}`)) as {
      date?: string;
      $ref?: string;
    } | null;
    if (!ev || !ev.date) continue;
    const ref = ev.$ref || "";
    const m = ref.match(/\/leagues\/([^/]+)\/events\//);
    const trueSlug = (m && m[1]) || slug;
    const ds = ymd(new Date(ev.date));
    const day = await fetchDay(trueSlug, ds);
    if (!day) return null;
    for (const e of day.events) {
      if (String(e.id) === String(espnId)) {
        const comp = e.competitions && e.competitions[0];
        const state = (comp && comp.status && comp.status.type && comp.status.type.state) || "pre";
        const item = mapEvent(e, day.leagueName, trueSlug, state === "in" ? "match_result" : "1x2");
        if (item) {
          espnIndex.set(item.match.externalId, item);
          return item;
        }
      }
    }
    return null;
  }
  return null;
}
