import "@/styles/stoneweave.css";
import type { Metadata } from "next";
import { SwButton, KineticText, LogoMark } from "@/components/stoneweave";
import { colorRoles, typeScale } from "@/lib/stoneweave/tokens";

export const metadata: Metadata = { title: "StoneWeave design system", robots: { index: false } };

/** A living reference of the tokens and primitives. Not linked from the site. */
export default function Styleguide() {
  return (
    <div className="sw-root" style={{ padding: "96px var(--sw-gutter) 120px" }}>
      <div className="sw-inner" style={{ display: "grid", gap: 96 }}>
        <header style={{ display: "grid", gap: 16 }}>
          <div className="sw-logo"><LogoMark />StoneWeave</div>
          <h1 className="sw-display" style={{ textAlign: "left" }}>Design system</h1>
          <p>Black, gray and one blue. No cards, no boxes: space and type do the structure.</p>
        </header>

        <section style={{ display: "grid", gap: 28 }}>
          <div className="sw-mono" style={{ color: "var(--sw-mute)" }}>Colour</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "40px 32px" }}>
            {colorRoles.map((c) => (
              <div key={c.token} style={{ display: "grid", gap: 10 }}>
                <div style={{ height: 56, background: c.value, outline: "1px solid var(--sw-line)" }} />
                <div className="sw-mono">{c.token}</div>
                <div className="sw-caption">{c.value}</div>
                <p style={{ fontSize: 14 }}>{c.role}</p>
              </div>
            ))}
          </div>
        </section>

        <section style={{ display: "grid", gap: 36 }}>
          <div className="sw-mono" style={{ color: "var(--sw-mute)" }}>Type</div>
          {typeScale.map((t) => (
            <div key={t.token} style={{ display: "grid", gap: 8 }}>
              <div className="sw-caption">{t.token} · {t.spec}</div>
              <div style={{ fontSize: `var(${t.token})`, textTransform: t.token.match(/display|title|section/) ? "uppercase" : "none", letterSpacing: t.token.includes("label") ? ".16em" : "-.03em", fontFamily: t.token.includes("label") ? "var(--sw-font-mono)" : undefined, color: t.token.includes("body") ? "var(--sw-mute)" : "var(--sw-fg)" }}>
                {t.sample}
              </div>
            </div>
          ))}
        </section>

        <section style={{ display: "grid", gap: 28 }}>
          <div className="sw-mono" style={{ color: "var(--sw-mute)" }}>Actions</div>
          <div style={{ display: "flex", gap: 32, alignItems: "center", flexWrap: "wrap" }}>
            <SwButton href="#">Solid: one per view</SwButton>
            <SwButton variant="link" href="#">Link: secondary</SwButton>
            <SwButton variant="quiet" href="#">Quiet: footer, tertiary</SwButton>
          </div>
        </section>

        <section style={{ display: "grid", gap: 20 }} data-in="true">
          <div className="sw-mono" style={{ color: "var(--sw-mute)" }}>Kinetic headline</div>
          <KineticText text={"Strong like stone.\nFlexible like thread."} className="sw-title" />
        </section>
      </div>
    </div>
  );
}
