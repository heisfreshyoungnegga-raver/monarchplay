# MonarchPlay — Architecture (DRAFT, prepared 2026-12-04)

Prepared while the GitHub repo is still pending. Nothing here is pushed or deployed. This is the architecture-first plan Prince's rules demand: design the architecture first, name the files, list every feature and page, then build.

## 1. What it is — the first page must say it
MonarchPlay is a Ghana-first, phone-first casino: GHS cash + coins, Mobile Money in and out, 46 games, provably-fair Crash. First screen: one headline, the real welcome offer, one Play Now button, live wins. No second CTA, no paragraph under the hero.

## 2. Name
**MonarchPlay** — decided 2026-12-04 16:55. Repo: `monarchplay` under `heisfreshyoungnegga-raver` — **created 2026-12-04, empty, public, default branch main**. Scaffold is built locally in `~/workspace/monarchplay-build/` and reported for push; nothing pushed yet. Database: Neon project `monarchplay`, ID `curly-truth-24328782`, region aws-us-west-2, Postgres 18, proxy `c-5.us-west-2.aws.neon.tech` — **created 2026-12-04 16:56:49Z, no tables yet**.

## 3. Stack (same proven stack as Royale Gold, rebuilt from scratch)
- Next.js 16.4.6 App Router + TypeScript 5 + React 19.3.0 + Tailwind CSS 4.3.3
- Postgres via Prisma 7.10.1 on Neon (`monarchplay` project above)
- `three` ^0.160.0 for hero / Crash / Dice / Coin Flip 3D — presentation only, never the result
- Auth: bcryptjs + JWT (`jose`, HS256) in httpOnly cookie, 7 days
- Money: `Decimal(12,2)`, rounded to pesewas. Coins are integers, **never convertible to cash** — no endpoint converts them.
- `POST /api/games/settle` is the only balance mover for games. Crash is provably fair (HMAC-SHA256, server seed revealed only after the round). Commission is computed at deposit time and frozen on `DepositEvent` — never rewrite history.

## 4. File map (names first, per Prince's rules)
```
monarchplay/
  DESIGN.md                  # design contract (draft, in this folder)
  ARCHITECTURE.md            # this file
  package.json               # name: monarchplay
  prisma/
    schema.prisma            # Postgres, source of truth (adapted from Royale Gold schema)
    seed.ts                  # owner + demo admin + trivia
  src/
    app/
      layout.tsx  globals.css  page.tsx            # homepage
      games/page.tsx  games/[slug]/page.tsx        # lobby + 46 game rooms
      wallet/page.tsx                              # one cashier, cash vs coins split
      account/page.tsx  settings/page.tsx
      admin/...   owner/...                        # staff, restyled in the new system
      api/...                                    # 194 routes, same shapes as API_CONTRACT.md
    components/
      Header.tsx  Hero.tsx  GameTile.tsx  Dock.tsx
      DepositModal.tsx  WithdrawSection.tsx  WalletCard.tsx  CoinCard.tsx
      AuthModal.tsx  Toasts.tsx  VerbTilt.tsx
      three/HeroSlot3D.tsx  three/CrashScene3D.tsx  three/Dice3D.tsx  three/CoinFlip3D.tsx
      games/*  staff-ui/*  owner/*  admin/*
    lib/
      games.ts  tiles.ts  auth.ts  money.ts  settle.ts  crash.ts
      commission.ts  ledger.ts  rewards.ts  vip.ts  tournaments.ts
      <gateway>.ts  # ShinobiPay-first for GHS MoMo; Flutterwave for NGN — confirm with Prince
  public/
    covers/  icons/  # real game art, 47 covers carried over; cheap flat SVGs replaced
  verify/  # screenshots: homepage 390 + 1440, one game room 390 + 1440, wallet 390, lobby 1440
```

## 5. Features (list before starting)
- Auth: register / login / logout / 2FA / email OTP / change password. Roles: **owner / admin / user** — owner does not imply admin; every action checked server-side.
- Wallet: deposit (MoMo MTN / Telecel / AirtelTigo, amount chips, fee + exact total before confirm), withdraw, history. Cash vs coins in separate, clearly labelled cards.
- Games: **46 slugs from `src/lib/games.ts`** (prompt said 31 — scaffold assumes 46, the code truth; Prince to confirm). Crash, Plinko, Mines, Dice, Limbo, Coin Flip, Wheel, Hi-Lo, Keno, Tower Climb, Slots, Roulette, Blackjack, Baccarat, plus arcade/skill/table.
- Live wins feed + Top Players podium from **real data only**. No invented winners, amounts or names.
- Referrals (5 coins), rewards/XP, trivia, tournaments, VIP tiers, KYC, tickets, campaigns, announcements, maintenance gate.
- Admin: players, money (deposits / withdrawals / ledger), commission, fraud, KYC, referrals, reports, tickets, tournaments, live feed.
- Owner: dashboard, finance (P&L, cashier, gateway, ledger), games (RTP, replays), people, reports/BI, settings (brands, CMS, KYC, risk, platform, support).
- Loaders on every click and upload. Cache where it helps. Rate-limiting on auth + money endpoints.

## 6. Pages & user flow
`/` (trust + Play in 3 seconds) → `/games` (search, filter, sort, 46 tiles) → `/games/[slug]` (one game, stake, balance, provably-fair hash, history) → `/wallet` (deposit/withdraw) → `/account` (profile, stats, transactions, settings). Auth is a slim modal, two-step flow, referral field kept. Header + footer on every page; balance chip always visible; one-tap Deposit.

## 7. Business model
GHS cash in via MoMo, coins as a separate play currency, commission frozen at deposit time, min stakes per game. No new payment gateway, currency or game without Prince's say-so. No sandbox mode — live is the default.

## 8. What does NOT change from Royale Gold (the money rules)
API shapes, Prisma money rules, settle logic, Crash provably-fair logic, auth/session, roles, referral/trivia/rewards rules. If a UI change needs a backend change, stop and list it as an open question — do not invent the endpoint.

## 9. Open questions (blocking the build)
1. GitHub repo `monarchplay` — Prince to create + add to the Muse GitHub App. (Tried 2026-12-04 16:57, GitHub App got 403 — only the owner can create it.)
2. Welcome offer — still blank. Hero slot stays `[OFFER — OWNER TO CONFIRM]`; never invent one.
3. Games count — 31 (prompt) vs 46 (games.ts). Scaffold uses 46.
4. Design direction — APPROVED 2026-12-04: Sapphire Court (navy #070D1A, sapphire #3B82F6, gold #F2C230, Space Grotesk + DM Sans). Royal Court rejected.
5. Payment gateways for launch — ShinobiPay-first for GHS (Royale Gold used ShinobiPay + Flutterwave + AlphaPay + Payteller + TheTeller in code); confirm which are live for MonarchPlay.
6. Vercel project + domain — not created yet.

## 10. Layout brief (Prince, 2026-12-04 17:17) — WAY different from Royale Gold
Mobile-first: the phone layout is the primary design, desktop adapts from it.
- Navigation lives in a fixed **bottom tab bar on phones** and a **left sidebar rail on desktop** — NOT Royale Gold's top header with centred nav links.
- Homepage hero is a **centred vertical stack** (crown emblem, headline, offer, one full-width CTA) — NOT a left-headline / right-3D split.
- Game tiles carry their info **below** the cover with a full-width Play button at the card bottom — NOT a hover overlay play button.
- Live wins run as a **ticker strip**, not a podium block in the middle of the page.
- Auth is a **bottom sheet on phones**, centred card on desktop.
- Same Sapphire Court tokens, same money/hard rules. Different positions for cards, buttons and nav throughout.
