import Link from "next/link";
import Hero from "@/components/Hero";
import GameTile from "@/components/GameTile";
import { GAMES_PAGE_GAMES, TILE_GAMES, LIVE_WINS, TOP_PLAYERS } from "@/lib/tiles";

export const dynamic = "force-dynamic";

function SectionHead({ title, count, href }: { title: string; count: number; href: string }) {
  return (
    <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, marginBottom: 14 }}>
      <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(26px, 4vw, 40px)", textTransform: "uppercase", margin: 0 }}>
        {title} <span style={{ color: "var(--color-gold)", fontSize: "0.6em" }}>{count}</span>
      </h2>
      <Link href={href} style={{ color: "var(--color-gold)", fontWeight: 700, textDecoration: "none", whiteSpace: "nowrap" }}>View all →</Link>
    </div>
  );
}

/** Homepage — one purpose: trust the casino and press Play in 3 seconds.
 * Mobile-first vertical flow: hero stack → steps → Originals grid →
 * category grids → live-wins ticker. No podium block, no second CTA. */
export default function HomePage() {
  const originals = TILE_GAMES.filter((g) => ["crash", "arcade"].includes(g.meta.tag)).slice(0, 8);
  const crash = TILE_GAMES.filter((g) => g.meta.tag === "crash");
  const slots = TILE_GAMES.filter((g) => g.meta.slots);
  const table = TILE_GAMES.filter((g) => g.meta.tag === "table" || g.meta.tag === "live");
  const coins = TILE_GAMES.filter((g) => g.currency === "coins").slice(0, 8);

  return (
    <div>
      <Hero />

      <section style={{ maxWidth: 1100, margin: "0 auto", padding: "28px 20px 0" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 10 }}>
          {[
            ["1", "Create your account", "Email, password, done."],
            ["2", "Deposit with MoMo", "MTN, Telecel or AirtelTigo."],
            ["3", "Play and win", "Cash out to MoMo."],
          ].map(([n, t, d]) => (
            <div key={n} className="card-flat" style={{ padding: 16, display: "flex", gap: 14, alignItems: "center" }}>
              <span style={{ width: 36, height: 36, flex: "none", borderRadius: 999, background: "linear-gradient(180deg,#FFD964,#D9A41C)", color: "#231600", fontWeight: 800, display: "grid", placeItems: "center" }}>{n}</span>
              <div><div style={{ fontWeight: 800 }}>{t}</div><div style={{ fontSize: 13, color: "var(--color-muted)" }}>{d}</div></div>
            </div>
          ))}
        </div>
      </section>

      <section style={{ maxWidth: 1100, margin: "0 auto", padding: "36px 20px 0" }}>
        <SectionHead title="Originals" count={originals.length} href="/games?filter=crash" />
        <div className="mp-stagger" style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 14 }}>
          {originals.map((g) => <GameTile key={g.slug} game={g} />)}
        </div>
      </section>

      <section style={{ maxWidth: 1100, margin: "0 auto", padding: "36px 20px 0" }}>
        <SectionHead title="Crash" count={crash.length} href="/games?filter=crash" />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 14 }}>
          {crash.map((g) => <GameTile key={g.slug} game={g} />)}
        </div>
      </section>

      {slots.length > 0 && (
        <section style={{ maxWidth: 1100, margin: "0 auto", padding: "36px 20px 0" }}>
          <SectionHead title="Slots" count={slots.length} href="/games?filter=slots" />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 14 }}>
            {slots.map((g) => <GameTile key={g.slug} game={g} />)}
          </div>
        </section>
      )}

      <section style={{ maxWidth: 1100, margin: "0 auto", padding: "36px 20px 0" }}>
        <SectionHead title="Table & Live" count={table.length} href="/games?filter=table" />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 14 }}>
          {table.map((g) => <GameTile key={g.slug} game={g} />)}
        </div>
      </section>

      <section style={{ maxWidth: 1100, margin: "0 auto", padding: "36px 20px 0" }}>
        <SectionHead title="Coin games" count={TILE_GAMES.filter((g) => g.currency === "coins").length} href="/games?filter=coins" />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 14 }}>
          {coins.map((g) => <GameTile key={g.slug} game={g} />)}
        </div>
      </section>

      <section style={{ marginTop: 40, borderTop: "1px solid var(--color-line-gold)", borderBottom: "1px solid var(--color-line-gold)", padding: "14px 0", overflow: "hidden" }}>
        <div className="micro-label" style={{ textAlign: "center", marginBottom: 8 }}>Live wins</div>
        {LIVE_WINS.length === 0 ? (
          <p style={{ textAlign: "center", margin: 0, color: "var(--color-muted)", fontSize: 14 }}>No wins on the board yet — be the first.</p>
        ) : (
          <div className="mp-ticker-track">
            {[...LIVE_WINS, ...LIVE_WINS].map((w, i) => (
              <span key={i} style={{ fontSize: 14 }}><b style={{ color: "var(--color-gold)" }}>{w.name}</b> won GH₵ {w.amount.toLocaleString()} on {w.game}</span>
            ))}
          </div>
        )}
        {TOP_PLAYERS.length > 0 && (
          <p style={{ textAlign: "center", margin: "10px 0 0", color: "var(--color-muted)", fontSize: 14 }}>
            Top player: {TOP_PLAYERS[0].name} — GH₵ {TOP_PLAYERS[0].amount.toLocaleString()} on {TOP_PLAYERS[0].game}
          </p>
        )}
      </section>

      <section style={{ maxWidth: 1100, margin: "0 auto", padding: "28px 20px 0", textAlign: "center" }}>
        <Link href="/games" className="btn-gold" style={{ width: "min(100%, 320px)", textDecoration: "none" }}>Browse all {GAMES_PAGE_GAMES.length} games</Link>
      </section>
    </div>
  );
}
