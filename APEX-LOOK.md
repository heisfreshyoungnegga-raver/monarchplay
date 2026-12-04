# SUPERSEDED — 2026-12-04: the ApexBet-look direction in this file is NO LONGER the target.
# Prince refined the brief the same day: UI = the ACTUAL Royale Gold look
# (midnight #070812 / gold #F2C230, Anton + Outfit, Royale Gold page structures
# — see DESIGN.md), FEATURES = ApexBet's platform + sportsbook, rendered in
# that Royale Gold UI. This file is kept as history only. Do NOT build from it:
# no sapphire blue, no light theme, no Space Grotesk / DM Sans, no ApexBet
# banner hero or landscape casino cards. The live site is Royale Gold's face
# with ApexBet's features — not ApexBet's face.

# MonarchPlay — APEX LOOK (ApexBet visual reference, Sapphire Court palette)

Contract for the ApexBet rebuild (2026-12-04). Read this + `DESIGN.md` before
changing anything. Parent owns `globals.css`, `Shell.tsx`, `layout.tsx`,
`Hero.tsx`, `GameTile.tsx`, `SectionHead.tsx`, `Dock.tsx`, `page.tsx`,
`BrandLogo.tsx`, `DESIGN.md`. Child owns the secondary pages (see §7).

## 0. What ApexBet looks like (measured, not guessed)

Live study 2026-12-04 18:07 (logged out, desktop 1920px) + local source
`~/workspace/apexbet/site/` + screenshot `~/workspace/apex-live-2026-11-21.png`.

- **Light by default**, dark mode behind a toggle. Light: page `#F5F7F9`,
  header/cards white `#FFFFFF`, borders very light grey-blue, section strips
  `#F5F8FC`, primary royal blue `~#2563EB`, amber odds `#D97706–#F59E0B` on
  pale grey-blue buttons `#E1E5EA/#EAEDF1`, green live/player counts, red/orange
  HOT badge, near-black headings, slate-grey secondary text. Dark mode: page
  `#04060A`, header `#010718`, cards `#0A0D13`, featured `#11161E`, same blue
  + amber accent.
- **Header:** white, full-width, ~60px, thin light-grey bottom border, centred
  ~1040px content. Logo left, nav left-aligned after logo (Home active blue,
  then Live/Sports/Scores/Games/Virtual/My Matches, ~13–14px medium
  dark-grey). Right: circular light-grey theme-toggle + search buttons, then
  "Login" (pale grey-blue pill, blue text) + "Join" (solid royal-blue pill,
  white text), both fully rounded ~30px tall. No balance/deposit area logged out.
- **Hero:** one wide fully-rounded (~16px) image banner ~1040×165px, rotating
  carousel; headline/figures baked into the banner art ("FLY HIGH, WIN BIG",
  glowing "18.75x", chips "MAX PAYOUT ₵50,000" / "RTP RATE 97.0%").
- **Quick actions:** white rounded card, 6 icon+label columns (Soccer, Today,
  Odds Filter, Instant Virtuals, Booking Codes, ALL), blue icons, bold small labels.
- **Section headers:** bold black ALL-CAPS ~15–18px, small blue icon in a
  pale-blue circle at the left, "More ›" at the right. Featured section also
  has ‹ › arrows + "BEST ODDS" label + filter pills.
- **Casino cards:** horizontal row, rounded ~12px, full-bleed art with dark
  gradient at the bottom; game name small white bottom-left; green player
  count bottom-right; amber HOT pill top-left + multiplier on the image; row
  overflows right (horizontal scroll).
- **Featured cards:** ~200px wide, ~12px radius, pale `#EAEDF1` bg with white
  inner; league left + kickoff right (small grey); team rows; bottom three
  equal odds buttons (tiny grey caps label above a larger amber figure).
- **Lists:** vertical white rows, hairline dividers, collapsible groups, date
  rows, small blue "BEST ODDS" label.
- **Buttons:** primary = solid royal blue, white bold, fully rounded pill
  ~50×30. Secondary = pale grey-blue pill, blue text. Filter pills: 1px
  light-grey border, grey text; active = solid blue + white text (or blue
  text + blue underline for tabs). Odds buttons: pale grey-blue, slightly
  rounded, tiny grey label over a larger amber number.
- **Footer:** white, top border, responsible-gambling text, 18+ badge,
  Ghana / National Gaming Board line, GENERAL links column, "© 2026 ApexBet".
- **Typography:** clean geometric/humanist sans throughout (Inter/system-like,
  no serif/display face). Section headings bold black caps 15–18px; labels
  dark navy medium 13–14px; league/time 11–12px mid-grey; odds bold 13–14px
  amber. Generous white space, hairlines, very light shadows, soft 12–16px
  radii. NOT heavy dark panels.
- **Floating button:** circular white "Open bet slip" button bottom-right,
  blue icon, soft shadow.
- **Mobile:** NOT observed (fixed 1920px window). Do not invent mobile
  behaviour for ApexBet; keep MonarchPlay's existing mobile-first collapse
  (bottom tab bar, sticky top bar, grids collapsing).

## 1. Tokens (globals.css — PARENT OWNS THIS FILE, do not edit it)

Semantic roles only; components must use these, never literal hex past the
token block. `:root` = dark Sapphire Court (APPROVED, default). A
`[data-theme="light"]` block carries ApexBet's light values. One file flip.

| Token | Dark (Sapphire Court) | Light (ApexBet) |
|---|---|---|
| `--bg-page` | `#070D1A` | `#F5F7F9` |
| `--bg-header` | `#0E1A2E` | `#FFFFFF` |
| `--bg-card` | `#14213D` | `#FFFFFF` |
| `--bg-card-2` | `#0F1930` | `#F5F8FC` |
| `--bg-strip` | `#0E1A2E` | `#F5F8FC` |
| `--bg-odds` | `#0F1930` | `#EAEDF1` |
| `--text` | `#EEF4FF` | `#0F1B2D` |
| `--text-2` | `rgba(238,244,255,.70)` | `#475569` |
| `--text-3` | `rgba(238,244,255,.55)` | `#64748B` |
| `--border` | `rgba(242,194,48,.25)` | `#E1E5EA` |
| `--border-soft` | `rgba(238,244,255,.10)` | `#E8ECF1` |
| `--accent` | `#3B82F6` | `#2563EB` |
| `--accent-soft` | `rgba(59,130,246,.14)` | `rgba(37,99,235,.10)` |
| `--accent-text` | `#7FB0FF` | `#2563EB` |
| `--gold` / `--gold-2` / `--gold-3` | `#F2C230` / `#FFD964` / `#D9A41C` | same (brand gold) |
| `--gold-text` | `#FFD964` | `#B45309` (readable on white) |
| `--amber` | `#F59E0B` | `#D97706` |
| `--hot` | `#F97316` | `#EA580C` |
| `--win` | `#3ED97E` | `#1FA855` |
| `--live` | `#E5322D` | `#DC2626` |
| `--lose` | `#FF8A80` | `#DC2626` |
| `--btn-primary-bg` | `linear-gradient(180deg,#FFD964,#D9A41C)` | `#2563EB` |
| `--btn-primary-text` | `#231600` | `#FFFFFF` |
| `--btn-secondary-bg` | `rgba(238,244,255,.06)` | `#EAEDF1` |
| `--btn-secondary-text` | `#EEF4FF` | `#2563EB` |
| `--field-bg` | `#070D1A` | `#FFFFFF` |
| `--bg-cta` | `#070D1A` always (dark CTA card, gold text — works in both themes) | same |

Radii (ApexBet): section cards 12px, tiles 12px, buttons fully-rounded pills,
inputs 10px, icon chips 8px. Shadows: light `0 1px 2px rgba(15,27,45,.06)`;
dark `0 10px 30px rgba(0,0,0,.45)`. Fonts stay Space Grotesk (display) +
DM Sans (body) — ApexBet uses a plain sans, but Prince approved this pairing;
do NOT switch to Montserrat/Inter.

## 2. Shared classes (globals.css, parent-owned)

- `.apx-card` — `background: var(--bg-card); border: 1px solid var(--border-soft); border-radius: 12px;`
- `.apx-section-head` — icon chip (32px, radius 8px, `var(--accent-soft)` bg,
  accent icon 16px) + title (15–18px, 800, uppercase, `letter-spacing:.02em`)
  + right-side "More ›" accent link (13px, 700) + optional ‹ › arrow circles.
- `.apx-pill` — 1px border, grey text, pill; `[aria-selected="true"]` solid
  `var(--accent)` + white text.
- `.apx-odds-btn` — `background: var(--bg-odds); border-radius: 8px;`
  tiny grey caps label over a larger amber/gold bold figure.
- `.apx-tabs` — underline tabs; active = accent text + 2px accent underline.
- `.apx-list-row` — hairline bottom divider, padding 12px 0/16px, no card.
- `.apx-btn-primary` — pill, min-height 40px (44 mobile), padding 10px 18px,
  14px 800, `var(--btn-primary-bg)` / `var(--btn-primary-text)`.
- `.apx-btn-secondary` — pill, same sizing, `var(--btn-secondary-bg)` /
  `var(--btn-secondary-text)`.
- `.apx-icon-btn` — 36px circle, `var(--bg-odds)` bg, accent icon.
- `.apx-field` — `var(--field-bg)`, 1px `var(--border)`, radius 10px,
  padding 12px, font 16px (prevents iOS zoom).

## 3. Header (Shell.tsx, parent-owned)

Sticky top, 60px, `var(--bg-header)` + blur, bottom border 1px
`var(--border-soft)`. Inner max-width 1040px, centred, padding 0 16px
(20px desktop). Left: crown + MONARCHPLAY wordmark (wordmark colour
`var(--text)`). Centre nav (≥1024px): Home, Games, Promotions, Jackpots,
Wallet, Account, Admin, Owner — 13–14px, 600, `var(--text-2)`, active =
`var(--accent)`. Right: search icon-btn (opens search popover over real
tile data), theme-toggle icon-btn (sun/moon, flips `data-theme`, persisted
in localStorage), balance chip when logged in (gold, bold, tabular-nums),
Deposit (primary pill) / Login (secondary pill) + Join (primary pill) when
logged out. Mobile (<1024px): logo, balance, Deposit, theme toggle; nav
hidden — the Dock covers it. No left sidebar anywhere.

## 4. Hero (Hero.tsx, parent-owned)

One wide banner card inside the 1040px column, margin-top 16px, radius
16px, min-height ~200px desktop (auto mobile). Background: navy gradient +
aviator SVG cover art at right, masked + gold radial glow. Left: eyebrow
pill, H1 "PLAY LIKE ROYALTY" (white, "ROYALTY" gold), gold subline, stat
chips "MAX PAYOUT ×5,000" / "RTP UP TO 99.0%" (green text — real values
from tile data), CTAs Play Now (primary) + Crash games (secondary), offer
pill `[OFFER — OWNER TO CONFIRM]` unchanged. Right: big glowing "×5,000"
gold figure (real: mines top prize). No fanned deck, no 3D coin in the hero.

## 5. Game tiles (GameTile.tsx, parent-owned)

ApexBet casino card: radius 12px, overflow hidden, `var(--bg-card)`,
1px `var(--border-soft)` border. Art 16/10 full-bleed cover with a dark
gradient at the bottom. HOT pill top-left (`var(--hot)`, white, 10–11px,
800, uppercase); NEW = accent bg; LIVE = live bg. Top-right MAX ×n pill
(dark scrim `rgba(7,13,26,.75)`, white text). Bottom-left over gradient:
name, white, 14px, 800. Bottom-right over gradient: green dot + players
count (inherited v48 tile data — do NOT invent, do NOT call it live).
Below art: one slim meta line (12px, `var(--text-2)`): "Min GH₵ 1 ·
RTP 97.0% · Cash". Whole card is the link; no circular Play button, no
meter. Tap = play.

## 6. Homepage order (page.tsx, parent-owned)

Header → hero banner → quick-actions card (6 icon+label columns: Games,
Crash, Slots, Table, Coin Games, All → `/games?filter=…`; accent icons,
bold 12–13px labels; horizontal scroll on mobile) → CASINO GAMES section
card (header + horizontal snap rail, tiles ~200px) → FEATURED GAMES card
(trophy icon chip + ‹ › arrows + "TOP PICKS" label + category filter pills
All/Crash/Slots/Table/Arcade, client-side filter, horizontal rail) → LIVE
WINS card (honest empty state, no invented wins) → HOW IT WORKS card
(numbered 3-col strip — a real sequence) → dark CTA card (gold headline,
primary button). No spotlight card. No gold CTA band.

## 7. Secondary pages (CHILD OWNS — see spawn brief)

Apply §1 tokens + §2 classes everywhere; same card language, same section
heads, same pills/buttons/tabs/lists. Page briefs:

- **Games lobby** (`app/games/page.tsx`): header card (title + count),
  search field (`.apx-field`, autofocus when `?focus=search`), filter pills
  (`.apx-pill`, active solid accent), sort select, grid of ApexBet tiles
  (2 cols mobile, 3 @768, 4 @1100), honest empty state. Sticky filter bar:
  `var(--bg-header)` blur + `var(--border-soft)` bottom border.
- **Game room** (`app/games/[slug]/page.tsx` + `components/games/*.tsx` +
  `StakeBar.tsx` + `HistoryRail.tsx`): header row (icon chip + game name +
  badge + RTP/min meta); arena = section card (felt tint ONLY for table/live
  rooms); StakeBar as three equal `.apx-odds-btn` quick-stake buttons +
  stake input + primary pill Play button; HistoryRail as vertical
  `.apx-list-row` rows (round #, result, multiplier) with hairlines.
- **Wallet** (`app/wallet/page.tsx` + `WalletCard.tsx` + `CoinCard.tsx`):
  section cards — Cash card (big balance, gold, tabular-nums; Stake/Winnings
  split bar), Coins card, cashier card with segmented Deposit/Withdraw tabs,
  MoMo network pills (MTN/Telecel/AirtelTigo, `.apx-pill`), amount chips as
  4 equal `.apx-odds-btn` buttons, exact total row before confirm (hairline
  separated), ledger as `.apx-list-row` rows. Keep demo-cashier behaviour.
- **Account** (`app/account/page.tsx`): profile card (crown icon avatar —
  never name-initial avatars), level progress (gold bar), balances strip (3
  equal stat cells, hairline dividers), `.apx-tabs` (Activity/Tickets/Rewards),
  lists as `.apx-list-row` rows.
- **Settings** (`app/settings/page.tsx`): hairline list rows with chevrons,
  2FA card, play-limits card, same card language.
- **Admin** (`app/admin/page.tsx`) / **Owner** (`app/owner/page.tsx`): stat
  strip as equal cells with hairline dividers (ApexBet featured-card style),
  `.apx-tabs`, tables keep `.mp-table` but borders `var(--border-soft)`,
  header labels 11px caps `var(--text-3)`.
- **Promotions** (`app/promotions/page.tsx`) / **Jackpots**
  (`app/jackpots/page.tsx`): section cards + `.apx-list-row` rows; no
  invented amounts — only real promotion/jackpot data.
- **AuthModal** / **DepositModal**: card radius 16px, big bold title,
  `.apx-field` fields, full-width primary pill button, secondary link;
  bottom-sheet on mobile (keep existing behaviour).

## 8. Hard rules (both tracks)

- Do NOT copy ApexBet's name, logo, bolt mark, wording, or banner images.
  Look only — layout, components, feel. MonarchPlay stays a 46-game casino:
  NO sportsbook, NO matches/odds content, NO bet slip.
- Keep: MonarchPlay name + crown mark, all 46 games + real logic/settle,
  money rules (Decimal(12,2) cash, coins never convertible, settle is the
  only balance mover, Crash provably fair), auth/session/roles, SVG covers
  (46/46, no binary refs), `[OFFER — OWNER TO CONFIRM]` as-is.
- Never invent winners, amounts, odds, RTPs, player counts, awards, licences.
  Player counts on tiles come from the inherited v48 tile data — reuse them,
  do not fabricate new ones.
- No hard-coded hex in components past the token block. Touch targets
  ≥44px. Focus-visible rings. `prefers-reduced-motion` respected.
  `overflow-x: clip` on html/body. Zero horizontal scroll / clipped text /
  overlap at 320/390/768/1024/1440.
- Do NOT push, do NOT deploy, do NOT touch live Neon. Work only in
  `~/workspace/monarchplay-relook/`. Build + lint must stay green.
