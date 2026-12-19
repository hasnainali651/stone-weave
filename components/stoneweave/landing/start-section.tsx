import { KineticText } from "../ui/kinetic-text";
import { Reveal } from "../ui/reveal";
import { SwButton } from "../ui/button";
import { start } from "@/lib/stoneweave/site";

/** The close: one sentence, one thread that draws itself, one button. */
export function StartSection({ studioHref }: { studioHref: string }) {
  return (
    <section className="sw-sec" id="sw-start">
      <Reveal className="sw-inner sw-cta">
        <KineticText text={start.title} className="sw-h2" />
        <svg viewBox="0 0 960 120" aria-hidden="true">
          <path d="M0,60 C120,0 200,120 320,60 S520,0 640,60 S840,120 960,60" />
        </svg>
        <SwButton href={studioHref}>{start.button}</SwButton>
        <div className="sw-caption">{start.note}</div>
      </Reveal>
    </section>
  );
}
