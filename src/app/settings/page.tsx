export const dynamic = "force-dynamic";

export default function SettingsPage() {
  return (
    <div style={{ maxWidth: 760, margin: "0 auto", padding: "24px 20px 0" }}>
      <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(30px, 5vw, 44px)", textTransform: "uppercase", margin: "0 0 14px" }}>Settings</h1>
      <div className="card" style={{ padding: 20 }}>
        <p style={{ margin: 0, fontSize: 14, color: "var(--color-muted)" }}>Password, two-factor authentication, play limits and notifications land here in the full rebuild.</p>
      </div>
    </div>
  );
}
