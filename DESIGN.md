# MonarchPlay — DESIGN.md (Royale Gold look, 2026-12-04)

One design system, one token file (`src/app/globals.css` `@theme` + CSS variables). No hard-coded brand hex in components. This is the **actual Royale Gold look** from the Master Prompt v2 (sections 3–7): midnight + gold, Anton + Outfit, Royale Gold's page structures — with the MonarchPlay name + crown mark, never the Royale Gold name. It **supersedes** the Sapphire Court / ApexBet-look direction (see `APEX-LOOK.md`, marked superseded): no sapphire blue, no light theme, no Space Grotesk / DM Sans, no ApexBet banner-hero or landscape casino cards.

Lineage (docs only, never user-facing): the tree this copy descends from was the original Royale Gold casino; its Nov 19–20 OnyxPlay rebrand (onyx `#08080A`, volt lime `#D4FF3F`, Archivo / Space Grotesk) is **not** the target and appears nowhere here.

## Overview
A premium casino + sportsbook. Midnight court, gold money, one memorable element: the crown mark. Everything else stays quiet and disciplined. Phone-first, GHS + MoMo, fast. Headlines short, descriptions one line max, no paragraphs anywhere a player reads.

## Colors (Master Prompt v2 §5.1 — exact)
| Token | Value | Use — and only this use |
|---|---|---|
| `--color-midnight` | `#070812` | Page base. Never flat black. Subtle radial glow. |
| `--color-midnight-2` | `#0B0E1E` | Second layer / hero glow base |
| `--color-steel` | `#141828` | Cards, panels, modals |
| `--color-steel-2` | `#10142A` | Raised surfaces, table rows |
| `--color-gold` | `#F2C230` | Money, CTAs, wins, logo. Never body text. |
| `--color-gold-2` | `#FFD964` | Gold gradient top |
| `--color-gold-3` | `#D9A41C` | Gold gradient bottom |
| `--color-cream` | `#FFF6D8` | Headings, primary text |
| `--color-muted` | `rgba(255,246,216,.70)` | Secondary text |
| `--color-muted-2` | `rgba(255,246,216,.55)` | Tertiary / captions |
| `--color-felt` | `#0C2B22` | Table / casino felt ONLY — game rooms, table games. Never a page background. |
| `--color-live` | `#E5322D` | Live indicator |
| `--color-win` | `#3ED97E` | Wins, success |
| `--color-lose` | `#FF8A80` | Losses, errors |
| `--line-gold` | `rgba(242,194,48,.25)` | Hairlines, card borders |
| `--line-soft` | `rgba(255,246,216,.10)` | Dividers inside cards |

Radii: cards **18px**, tiles **16px**, buttons **12px**, pills **999px**, inputs **10px**. Shadows: card `0 10px 30px rgba(0,0,0,.45)`; header on scroll `0 8px 24px rgba(0,0,0,.5)`; gold CTA `0 8px 20px rgba(242,194,48,.28)`. Gold gradient (CTAs, logo, money only): `linear-gradient(180deg,#FFD964,#D9A41C)`, dark text `#231600`. Dark only — there is no light theme and no theme toggle.

Legacy alias names (`--color-navy`, `--color-ice`, `--accent`, `--accent-text`, `--accent-soft`, `--bg-*`, `--text*`) still exist in `globals.css` and resolve to these same Royale values, so older inline `var(--accent…)` references flip to gold automatically. New code must use the `--color-*` names, never the aliases.

## Typography (§5.2)
| Role | Font | Size | Weight |
|---|---|---|---|
| Hero headline | Anton, display | `clamp(44px,7vw,84px)` | 400, uppercase, leading 0.95, max 3 lines desktop / 2 phone |
| Section title | Anton, display | `clamp(26px,4vw,40px)` | 400, uppercase, one line + count + arrow |
| Card / UI title | Outfit | 17–18px | 800, sentence case |
| Body | Outfit | 15–16px | 400–500, line-height 1.5 |
| Micro-label | Outfit | 11px | 800, uppercase, letter-spacing `.08em` |
| Money / balance | Outfit, tabular-nums | Bold, largest number in its context | 800, gold when a balance or win |
| Button | Outfit | 14–15px | 800, letter-spacing `.02em` |

Fonts load via `next/font/google` (Anton 400, Outfit 400/500/700/800). The build VM's egress proxy intermittently fails the Google Fonts fetch (transient ECONNRESET — a retry succeeds); self-hosted woff2 was tried and reverted because binaries in `public/` break the GitHub snapshot push (text-only, 16 MB cap).

## Layout
- **Header (slim, sticky, 60px):** logo + Anton wordmark left, Sports / Live / Games / Scores / My Bets / Promotions centre (desktop), balance chip (cash GH₵ + coins) + gold Deposit + hamburger right. Mobile: logo, balance, Deposit, hamburger — centre nav lives in the hamburger panel. On scroll: blur + shadow + gold hairline. No second header row.
- **Hero (full-width band directly under the header, gold glow):** eyebrow pill, big Anton headline, one-line sub, stat chips from real tile data, TWO CTAs (gold "Play Now" + glass "Browse sports"), `[OFFER — OWNER TO CONFIRM]` pill, BIG 3D gold coin right (lazy, `dynamic()`, spin + float + shine, static on reduced-motion / phones).
- **Homepage order:** hero → announcements (dismissible, per session) → quick actions → featured matches carousel → "All the games" grid with fchip filters → Originals row → New / Slots / Table / Crash / Arcade rows → promo-gold card → Top Players podium + live wins feed → how-it-works (3 steps) → responsible-play strip → footer.
- **Footer:** brand + columns (Games / Sports / Company / Help), MoMo payment marks, responsible-play line, 18+ mark, giant wordmark, © bar. No dead links.
- **Game tiles (§5.4):** 3:4 portrait, 16px radius, real SVG cover art filling the tile, HOT/NEW/LIVE pill top-left, MAX ×n pill top-right, name bottom-left over the gradient. Desktop hover: lift 4px + gold ring + Play button centre. Tap = play. Meta line below (Min · RTP · Cash/Coins) so phone players always see it.
- **Rows:** title + count + "View all →" on one line; mobile horizontal scroll-snap, tile ~62vw, peek the next tile. Desktop grid 4–6 across. Empty state is honest: "No games match that filter." + "Clear filters".
- **Game rooms:** same shell for all 46 — icon chip + Anton title + tag pill + Min/RTP/Max meta, room card (felt `#0C2B22` only for table/live rooms), provably-fair strip for Crash (one line), last-10-rounds rail below. Fully playable at 390px.

## Sportsbook (ApexBet's features, Royale Gold's face)
Presentation borrowed from ApexBet (`~/workspace/apexbet/site/`): match rows, 1X2 odds buttons, bet slip, My Bets / My Matches, booking codes, quick actions, account hub. Never ApexBet's name, logo, wording, or images. Never invent a fixture, team, kickoff time, or odd — an empty feed shows an honest empty state.

- **Featured matches carousel** (homepage): match cards — league, teams, kickoff, three 1X2 odds buttons.
- **Sports `/sports`:** collapsible league groups, date rows (Today / Tomorrow / date), match rows (kickoff + stacked teams + odds under 1 / X / 2 headings), league filter + team/league search.
- **Live `/live`:** live scores + minute, 30s refresh. **Scores `/scores`:** finished matches, final scores, 60s refresh.
- **Bet slip** (`src/components/BetSlip.tsx`, context in `Shell`): floating gold button with selection count, bottom sheet (phone) / card (desktop). Single / Multiple / System tabs; stake entry; total odds; total stake; potential win; place bet → `POST /api/sports/bets`; receipt shows the booking code. Booking-code load: input → `GET /api/sports/bets?code=` → selections land in the slip. System bets: stake per combination, potential win = sum over combinations (max, all correct).
- **My Bets `/my-bets`:** sports bets (All / Open / Won / Lost, cash-out for open bets) + casino per-game stats + booking-code entry. **My Matches `/my-matches`:** distinct matches bet on, with each bet's status. Both sign-in-gated like ApexBet's ("Sign in to see the bets placed with your wallet.").
- **Admin `/admin` → Matches tab:** live + upcoming matches from the feed; per match — Save odds (three 1X2 inputs), Feature / Unfeature (homepage carousel), Hide, Kill.
- **Owner `/owner` → Sports tab:** read-only oversight — live / upcoming / featured counts + match table; controls live in Admin.

### Sports API contract (expected — backend agent is wiring it)
`src/components/sports/api.ts` is the single client; it normalises shape variants and returns `[]` / `null` on any failure.
| Endpoint | Shape |
|---|---|
| `GET /api/sports/matches/featured` | `{ matches: SportsMatch[] }` |
| `GET /api/sports/matches/upcoming` | `{ matches: SportsMatch[] }` |
| `GET /api/sports/matches/live` | `{ matches: SportsMatch[] }` |
| `GET /api/sports/matches/results` | `{ matches: SportsMatch[] }` |
| `GET /api/sports/matches/:id` | `{ match: SportsMatch }` |
| `GET /api/sports/bets` | `{ bets: SportsBet[] }` (signed-in user) |
| `GET /api/sports/bets?code=XXXX` | `{ bet: SportsBet }` (booking-code load) |
| `POST /api/sports/bets` | Body `{ type, selections, stake, systemSize? }` → `{ bet: SportsBet }` |
| `POST /api/sports/bets/:id/cashout` | → `{ bet: SportsBet }` |
| `POST /api/admin/matches/:id` | Body `{ action: "feature" \| "unfeature" \| "hide" \| "kill" \| "odds", odds?: { home, draw, away } }` |

`SportsMatch`: `{ id, league, country?, kickoff (ISO), status: "upcoming"|"live"|"finished", home, away, homeScore?, awayScore?, minute?, odds: { home, draw, away }, featured? }`. Odds accept `{ home, draw, away }` | `{ "1","X","2" }` | `{ homeWin, draw, awayWin }`. A match with no odd > 1 never renders as bettable. **Not yet live (2026-12-04 19:xx):** the sports endpoints above do not exist in this tree yet — the backend agent is building them; the UI degrades to honest empty states until they land. The admin match-controls route is also expected, not live: until it exists, the Admin Matches tab shows "Match controls are not live yet".

### Already-live sports data (no new contract needed)
- Live wins feed (homepage): `GET /api/games/history` → `{ wins: [{ name, amount, game }] }` (real GameResults, empty when none).
- My Bets casino stats: `GET /api/games/stats` → per-game `{ played, wins, losses, streak, best }`.
- Top Players podium: `TOP_PLAYERS` in `src/lib/tiles.ts` is an empty array — the podium renders an honest empty state until a real top-players source exists. No winners are ever invented.

## Wallet / cashier (§5.6)
One cashier. Cash and coins in **separate, clearly labelled cards** — never mixed, never convertible. Deposit: amount chips → MoMo network picker (MTN / Telecel / AirtelTigo) → number field → fee + **exact total shown before confirm** → big gold confirm. Withdraw: same discipline, same layout. Errors: one line, in place, next to the field. Wallet page also links to My Bets / My Matches; history lives at `#history`.

## Account / auth
Account: profile hero (crown avatar, never name-initial avatars), level progress (gold bar), balances strip (Cash / Coins / SIM), **account hub rows** (My Bets, My Wallet, My Matches, Promotions, Settings — ApexBet's menu, all real destinations), underline tabs (Activity / Support tickets / Daily rewards). Auth: slim modal, two-step register (account → referral code + country Ghana/Nigeria), one-line errors, 2FA code step kept.

## Admin / Owner
Same design system (tokens, header, tables, cards). **No logic, permission, or endpoint change.** Admin tabs: Attention / Withdrawals / Players / Tickets / KYC / Codes / Commission / **Matches** (new). Owner tabs: Dashboard / Games / Admins / Dials / Analytics / **Sports** (new, read-only oversight). Owner page is restyled in place, no section dropped.

## Components
Primary button: gold gradient, dark text, min-height 48px (44px mobile), hover brightness 1.06 + lift 1px, active press 1px, disabled 40% opacity. Secondary: dark glass, 1px gold hairline, cream text, hover gold tint. Danger: red glass, red text, Remove / Reject / Cancel only. Ghost: no bg, gold text, underline on hover, links only. Every button has a visible gold focus ring and does something real — no dead buttons. Odds buttons: steel bg, tiny grey label over a bold gold figure; selected = gold gradient fill, dark text.

## Motion (budgets)
- **Hero 3D (Three.js):** BIG gold coin (radius 1.55, minted rim ring) + gold orbit ring + 150 gold particles, lazy via `dynamic()`, pauses off-screen, resizes with its container, disposes on unmount, static frame on reduced-motion. Motion: slow spin + gentle float (sin bob) + slow tumble + an orbiting shine light sweeping the coin face. Hero band sits directly under the header with a radial gold glow; headline/CTAs stagger in (600ms max).
- **Motion system (`globals.css`, single source):** transform + opacity only, never width/height/top/left, never `transition: all`; easing `cubic-bezier(.22,1,.36,1)`; micro-motion 180–320ms, hero 600ms max. Scroll reveal via `Reveal.tsx` (IntersectionObserver, once, 560ms fade-up; hidden state applied only after JS mounts, so no-JS renders stay visible). Gold sheen sweep on primary buttons (hover) and on tile art (hover, desktop). Tiles stagger in on mount (40ms steps, first 8). Bet-slip sheet slides up on open, FAB pops in. Auth/Deposit modals: backdrop fades, card slides up. Header menu + search popover pop in. Loading states are shimmer skeletons (sports/live/scores/wallet/home featured), never bare "Loading…" text.
- **Tiles:** lift + gold ring + Play slides in (desktop only). Live-feed rows slide in. `prefers-reduced-motion` disables 3D / tilt / ticker / pulse / reveal / sheen / skeletons (all static, all content visible). Mobile gets the static hero — a phone must never lag because of the 3D.

## Do's and Don'ts
- Do: one purpose per page, one main CTA, real numbers only, real game art only, honest empty states; keep Play disabled until auth confirms a signed-in user (never an enabled Play while signed out); quick-stake chips never below the room minimum; the roulette wheel always shows its numbers; history never sits on an endless loader (8s timeout → honest empty state).
- Don't: invent offers, odds, fixtures, RTPs, winners, review counts, awards, licences; emoji as icons; name-initial avatars; a second header row; a wall of text; any blue accent; a light theme; the words "Royale Gold", "OnyxPlay", "onyx", or "volt" anywhere user-facing.
- Don't touch: any API route, Prisma schema, money maths, commission, settle logic, crash provably-fair logic, auth/session, roles, referral/trivia/rewards rules, or any endpoint's request/response. If a UI change needs a backend change, list it as an open question — do not invent the endpoint.

## Files changed (Royale Gold rebuild, 2026-12-04)
- **Tokens:** `src/app/globals.css` (full rewrite — Royale tokens, dark only, all legacy class names re-pointed, new `.rg-*` + sports classes); `public/fonts/` was tried for self-hosted woff2 and reverted (binaries break the snapshot push).
- **Brand/shell:** `src/app/layout.tsx` (Anton + Outfit, Royale footer with Games/Sports/Company/Help + MoMo marks + giant wordmark), `src/components/BrandLogo.tsx` (gold band, Anton wordmark), `src/components/Shell.tsx` (sports nav, hamburger, cash+coins balance, slip provider, theme toggle removed).
- **Home/casino:** `src/app/page.tsx` (Royale structure + featured carousel + Originals + honest empty states), `src/components/Hero.tsx` (split hero, one CTA), `src/components/GameTile.tsx` (3:4 portrait), `src/components/SectionHead.tsx` (token flip), `src/components/Dock.tsx` (token flip), `src/components/three/HeroSlot3D.tsx` (gold coin/ring/particles), `src/components/WalletCard.tsx` + `CoinCard.tsx` (token flips), `src/components/StakeBar.tsx` + `src/components/games/shared.tsx` + `HistoryRail.tsx` + `CrashRoom.tsx` + `ChanceRoom.tsx` + `SkillRoom.tsx` + `TriviaRoom.tsx` (blue hexes → gold/cream; horse + tetris piece blue → violet `#8a7cff`, gameplay colours only).
- **Pages:** `src/app/games/page.tsx` (+ Live filter), `src/app/games/[slug]/page.tsx` (trimmed provably-fair strip), `src/app/wallet/page.tsx` (My Bets / My Matches links), `src/app/account/page.tsx` (account hub rows), `src/app/settings/page.tsx` (token flip), `src/app/admin/page.tsx` (Matches tab), `src/app/owner/page.tsx` (Sports tab), `src/app/promotions/page.tsx` (per-promo CTA), `src/app/jackpots/page.tsx` (token flip).
- **Modals:** `src/components/AuthModal.tsx`, `src/components/DepositModal.tsx`, `src/components/Toasts.tsx` (token flips).
- **Sportsbook (new):** `src/components/sports/api.ts` (contract + normaliser), `src/components/sports/MatchBits.tsx` (MatchRow / MatchCard / LeagueGroups / EmptyMatches), `src/components/BetSlip.tsx` (slip context + sheet), `src/app/sports/page.tsx`, `src/app/live/page.tsx`, `src/app/scores/page.tsx`, `src/app/my-bets/page.tsx`, `src/app/my-matches/page.tsx`.
- **Docs:** `DESIGN.md` (this rewrite), `APEX-LOOK.md` (superseded note, file kept).
