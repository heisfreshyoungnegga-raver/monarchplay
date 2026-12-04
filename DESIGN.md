# MonarchPlay — DESIGN.md (APPROVED direction: Sapphire Court, 2026-12-04)

One design system, one token file (`src/app/globals.css` `@theme` + CSS variables). No hard-coded hex in components. This follows the BitStarz prompt's structure, but the identity is MonarchPlay's own — it is **not** Royale Gold's gold-on-midnight, and it is **not** OnyxPlay's onyx + volt lime. Royal Court (purple + champagne, Fraunces + Outfit) was drafted 2026-12-04 and **rejected by Prince** — he asked for 3 new palettes and picked **Sapphire Court**.

## Overview
A sovereign, premium casino. Deep navy court, sapphire blue, classic gold, one memorable element: the crown mark. Everything else stays quiet and disciplined. Phone-first, GHS + MoMo, fast. Headlines short, descriptions one line max, no paragraphs anywhere a player reads.

## Colors (approved — "Sapphire Court")
| Token | Value | Use |
|---|---|---|
| `--color-navy` | `#070D1A` | Page base. Never flat black. Subtle radial glow. |
| `--color-navy-2` | `#0E1A2E` | Second layer / hero glow base |
| `--color-steel` | `#14213D` | Cards, panels, modals |
| `--color-steel-2` | `#0F1930` | Raised surfaces, table rows |
| `--color-gold` | `#F2C230` | Money, CTAs, wins, logo. Never body text. |
| `--color-gold-2` | `#FFD964` | Gold gradient top |
| `--color-gold-3` | `#D9A41C` | Gold gradient bottom |
| `--color-ice` | `#EEF4FF` | Headings, primary text |
| `--color-muted` | `rgba(238,244,255,.70)` | Secondary text |
| `--color-muted-2` | `rgba(238,244,255,.55)` | Tertiary / captions |
| `--color-sapphire` | `#3B82F6` | Sapphire accent ONLY — live badges, VIP, crown details. Never a page background, never a blue-to-purple gradient. |
| `--color-felt` | `#0C2B22` | Table / casino felt ONLY — game rooms. Never a page background. |
| `--color-live` | `#E5322D` | Live indicator |
| `--color-win` | `#3ED97E` | Wins, success |
| `--color-lose` | `#FF8A80` | Losses, errors |
| `--line-gold` | `rgba(242,194,48,.25)` | Hairlines, card borders |
| `--line-soft` | `rgba(238,244,255,.10)` | Dividers inside cards |

Radii: cards 18px, tiles 16px, buttons 12px, pills 999px, inputs 10px. Shadows: card `0 10px 30px rgba(0,0,0,.45)`; gold CTA `0 8px 20px rgba(242,194,48,.28)`. Gold gradient (CTAs, logo, money only): `linear-gradient(180deg,#FFD964,#D9A41C)`, dark text `#231600`.

## Typography
| Role | Font | Size | Weight |
|---|---|---|---|
| Hero headline | Space Grotesk, display | `clamp(44px,7vw,84px)` | 700, uppercase, leading 0.95, max 3 lines desktop / 2 phone |
| Section title | Space Grotesk, display | `clamp(26px,4vw,40px)` | 700, uppercase, one line + count + arrow |
| Card / UI title | DM Sans | 17–18px | 700, sentence case |
| Body | DM Sans | 15–16px | 400–500, line-height 1.5 |
| Micro-label | DM Sans | 11px | 700, uppercase, letter-spacing .08em |
| Money / balance | DM Sans, tabular-nums | Bold, largest number in its context | 800, gold when a balance or win |
| Button | DM Sans | 14–15px | 700, letter-spacing .02em |

Space Grotesk (modern, distinctive display) + DM Sans (clean, highly readable body) is the deliberate break from Royale Gold's Anton + Outfit and OnyxPlay's Archivo + Space Grotesk.

## Layout
Slim sticky header (56–64px): logo + wordmark left, Games / Originals / Live / Winners / Promos centre (desktop), balance chip + gold Deposit + avatar right. Mobile: logo, balance, Deposit, hamburger. On scroll: blur + shadow + gold hairline. Game tiles 3:4 portrait, real cover art, provider pill top-left, hover lifts 4px with gold ring + Play button (desktop), tap = play (mobile). Rows: title + count + "View all →" on one line; mobile scroll-snap, tile ~62vw.

## Elevation & Depth
One elevation language: flat dark surfaces + one soft shadow + gold hairline. No card-inside-a-card, no heavy shadows mixed with flat panels.

## Shapes
See radii above. Crown mark: original SVG, works at 26px in the header and 200px in the footer, plus a single-colour white-on-dark version. Reusable component (`src/components/BrandLogo.tsx`), same component everywhere.

## Components
Primary button: gold gradient, dark text, min-height 48px (44px mobile), hover brightness 1.06 + lift 1px, active press 1px, disabled 40% opacity. Secondary: dark glass, 1px gold hairline, ice text. Danger: red glass, red text, Remove / Reject / Cancel only. Ghost: no bg, gold text, underline on hover, links only. Every button has a visible gold focus ring and does something real — no dead buttons.

## Motion (budgets)
Hero 3D (Three.js, lazy, `dynamic()`, static fallback, pauses off-screen, ≤250KB JS, ≤60fps desktop, mobile gets static/2D). Micro-motion 180–320ms, hero 600ms max, easing `cubic-bezier(.22,1,.36,1)`. Win burst capped at 80 particles, 900ms max. `prefers-reduced-motion` disables 3D / parallax / confetti / tilt.

## Do's and Don'ts
- Do: one purpose per page, one main CTA, real numbers only, real photos / real game art only.
- Don't: invent offers, odds, RTPs, winners, review counts, awards, licences; emoji as icons; name-initial avatars; flat SVG covers where real art exists; a second header row; a wall of text; a purple-to-blue gradient; a card inside a card.

## APEX LOOK (2026-12-04 — Prince: "rebuild it with the reference of ApexBet and its looks")

ApexBet (`~/workspace/apexbet/site/`, live https://apexbet.site, screenshot
`~/workspace/apex-live-2026-11-21.png`, live study 2026-12-04 18:07) is the
visual reference for MonarchPlay's LOOK — layout, components, feel — never
its identity (no ApexBet name, bolt mark, wording, or banner images), and
never its sportsbook content (MonarchPlay stays a 46-game casino).

ApexBet's look: top header ~60px (logo left, nav centre, search + theme
toggle + Login/Join pills right, centred ~1040px column); wide rounded
banner hero (~16px radius, headline baked into art, stat chips); quick-actions
card (6 icon+label columns); section cards with icon-chip + bold caps
headers + "More ›"; casino cards as full-bleed art rows with name + player
count over a bottom gradient, HOT pill top-left; filter pills (active = solid
accent); odds buttons (pale bg, tiny grey label over a larger amber figure);
vertical hairline lists; white footer with top border, GENERAL links, 18+
badge. Clean sans, generous white space, 12–16px radii, light shadows.

The rebuild is token-driven (`src/app/globals.css`): `:root` = dark Sapphire
Court (approved default), `[data-theme="light"]` = ApexBet light. A theme
toggle in the header flips it; the palette flips in that one file.

### Palette differences — ApexBet vs Sapphire Court (for Prince's one-tap pick)

| Token | ApexBet (live, LIGHT default) | Sapphire Court (MonarchPlay, approved) |
|---|---|---|
| Page background | Pale blue-grey `#F5F7F9` | Deep navy `#070D1A` |
| Header / cards | White `#FFFFFF` | Navy `#0E1A2E` / steel `#14213D` |
| Card inner / strips | Pale `#F5F8FC` | Navy-2 `#0E1A2E` / steel-2 `#0F1930` |
| Text | Near-black navy `#0F1B2D` | Ice `#EEF4FF` |
| Secondary text | Slate `#475569` / `#64748B` | `rgba(238,244,255,.70/.55)` |
| Borders | Light grey-blue `#E1E5EA` | Gold hairline `rgba(242,194,48,.25)` |
| Primary accent | Royal blue `~#2563EB` | Sapphire `#3B82F6` |
| Primary button | Solid royal blue, white text | Gold gradient `#FFD964→#D9A41C`, dark text |
| Gold / amber figures | Amber `#D97706–#F59E0B` | Classic gold `#F2C230` |
| Success green | Deep `#1FA855` | Bright `#3ED97E` |
| HOT badge | Red/orange | Orange `#F97316` |
| Radius | 12px cards/tiles, pill buttons | 12px cards/tiles (adopted from ApexBet), pill buttons |
| Fonts | Plain sans (Inter/system-like) | Space Grotesk + DM Sans (approved, kept) |
| Hero | Photographic banner, dark maroon/black | Navy gradient + SVG art, dark in both themes |

Dark mode exists on ApexBet too (page `#04060A`, header `#010718`, cards
`#0A0D13`, same blue + amber) — close to Sapphire Court's darkness, but with
blue/amber accents instead of gold. **Decision pending with Prince:** light
like ApexBet, or dark Sapphire Court with ApexBet's layout (current default).

