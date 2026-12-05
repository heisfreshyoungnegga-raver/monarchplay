# MonarchPlay

Ghana-first, phone-first casino: GHS cash + coins, Mobile Money in and out,
46 games, provably-fair Crash. Rebuilt from scratch from the Royale Gold
codebase — same proven stack and money rules, new brand, new Sapphire Court
design, mobile-first layout that is deliberately NOT Royale Gold's layout.

## Stack
Next.js 16.4.6 (App Router) + TypeScript + React 19 + Tailwind CSS 4.
Postgres via Prisma 7 on Neon. `three` for the hero / Crash / Dice / Coin
Flip 3D — presentation only, never the result.

## Design
`DESIGN.md` is the contract: Sapphire Court — navy `#070D1A`, sapphire
`#3B82F6`, gold `#F2C230`, ice `#EEF4FF`, Space Grotesk + DM Sans. One token
file (`src/app/globals.css`); no hard-coded brand hex in components.

Layout brief (Prince, 2026-12-04): mobile-first — bottom tab bar on phones,
left sidebar rail on desktop, centred hero stack, tile info below the cover
with a full-width Play button, live wins as a ticker. Different positions
for cards, buttons and nav throughout.

## Quick start (local)
```bash
cp .env.example .env        # then fill in DATABASE_URL + JWT_SECRET
npm install
npm run db:generate         # generate Prisma Client
npm run db:push             # create tables (no migrations yet)
npm run db:seed             # owner + demo admin + 45 trivia questions
npm run dev                 # http://localhost:3000
```

Demo accounts (seeded): owner `owner@monarchplay.com` / `owner123`,
admin `admin@monarchplay.com` / `admin123` (10% commission, code `MP-DEMO1`).

First-account rule (live): the seeded accounts above are deleted from the
live database, so the first person to register on the live site is created
as role `owner` — admin + super admin, opening `/admin` and `/owner` with
those same credentials. Every later signup is role `user`.

## Local database (this VM has no Postgres)
Same SQLite stand-in pattern as Royale Gold (dev only, never production):
```bash
export DATABASE_URL="file:./dev.db"
node scripts/make-sqlite-schema.mjs
npx prisma generate --schema prisma/schema.sqlite.prisma
npx prisma db push --schema prisma/schema.sqlite.prisma
npx tsx prisma/seed.ts
```
Before handing over, regenerate the Postgres client:
`npx prisma generate` (from `prisma/schema.prisma`) + `npm run build`.

## Money rules (non-negotiable, unchanged from Royale Gold)
- Cash and coins are separate and never convertible — no endpoint converts them.
- Money is `Decimal(12,2)`, rounded to pesewas. Coins are integers.
- `POST /api/games/settle` is the only balance mover for games. Crash is
  provably fair (HMAC-SHA256, server seed revealed only after the round).
- Commission is computed at deposit time and frozen on `DepositEvent` —
  never rewrite history. (Scaffold: legacy flat-% model; the
  revshare/turnover rules engine is a full-rebuild item — see below.)
- Auth: `bcryptjs` + JWT (`jose`, HS256) in httpOnly cookie `mp_session`, 7 days.

## Scaffold status — what is real, what is not yet
REAL: scaffold builds; homepage, games lobby (all 46, search/filters/sort),
game-room shells, wallet shell, account/settings shells, admin + owner
shells, auth modal (register/login/logout/me live), deposit (demo-gateway
gate), withdraw request, settle, server-drawn roulette, crash round/reveal,
ledger/history, announcements, health.
NOT YET (full rebuild): playable game engines for the other 45 games,
admin/owner data tables + actions, 2FA verify step, live MoMo gateways
(ShinobiPay/Flutterwave/AlphaPay/Payteller/Theteller), promotions engine,
fixed-deposit, risk rules, per-player limits, win-economy factor + win
allowance cap, jackpots, commission rules engine, KYC/tickets/tournaments
flows, Vercel project + domain, live Neon migration.
