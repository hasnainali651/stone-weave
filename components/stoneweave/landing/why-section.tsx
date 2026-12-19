import { KineticText } from "../ui/kinetic-text";
import { Reveal } from "../ui/reveal";
import { SwButton } from "../ui/button";
import { why } from "@/lib/stoneweave/site";

/** Context: the old way and the new way side by side as two plain numbered lists. */
export function WhySection({ onBack }: { onBack: () => void }) {
  return (
    <section className="sw-sec" id="sw-why">
      <Reveal className="sw-inner">
        <div className="sw-eyebrow">{why.eyebrow}</div>
        <KineticText text={why.title} className="sw-h2" />
        <div className="sw-vs sw-fade">
          <div className="is-old">
            <div className="sw-mono">{why.oldWay.label}</div>
            <ol>{why.oldWay.steps.map((s) => <li key={s}>{s}</li>)}</ol>
          </div>
          <div>
            <div className="sw-mono">{why.newWay.label}</div>
            <ol>{why.newWay.steps.map((s) => <li key={s}>{s}</li>)}</ol>
          </div>
        </div>
        <div style={{ marginTop: 22 }}>
          <SwButton variant="link" onClick={onBack}>{why.linkLabel}</SwButton>
        </div>
      </Reveal>
    </section>
  );
}
