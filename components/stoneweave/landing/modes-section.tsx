"use client";

import { useEffect, useRef, useState } from "react";
import { KineticText } from "../ui/kinetic-text";
import { Reveal } from "../ui/reveal";
import { SwButton } from "../ui/button";
import { modes } from "@/lib/stoneweave/site";

const GLYPHS = "▒▓░<>/{}[]#$%";

/** Types a string in with a short scramble. Reduced motion: instant. */
function useScramble(target: string, reducedMotion: boolean) {
  const [out, setOut] = useState(target);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (reducedMotion) return;
    let f = 0;
    timer.current = setInterval(() => {
      f++;
      const k = Math.floor((target.length * f) / 16);
      setOut(target.slice(0, k) + [...target.slice(k)].map((ch) => (/\s/.test(ch) ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])).join(""));
      if (f >= 16 && timer.current) { clearInterval(timer.current); setOut(target); }
    }, 30);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [target, reducedMotion]);
  return reducedMotion ? target : out;
}

/** Control: Agent, Plan, Ask. Names on the left, the chosen mode on the right. No cards, no rules. */
export function ModesSection({ reducedMotion, studioHref }: { reducedMotion: boolean; studioHref: string }) {
  const [m, setM] = useState(0);
  const mode = modes.items[m];
  const demo = useScramble(`> ${mode.demoPrompt}\n\n${mode.demoResult}`, reducedMotion);
  return (
    <section className="sw-sec sw-sec--glow" id="sw-modes">
      <Reveal className="sw-inner">
        <div className="sw-eyebrow">{modes.eyebrow}</div>
        <KineticText text={modes.title} className="sw-h2" />
        <div className="sw-modes">
          <div className="sw-mlist" role="group" aria-label="Modes">
            {modes.items.map((it, i) => (
              <button
                key={it.name}
                type="button"
                className="sw-mode"
                aria-pressed={m === i}
                onClick={() => setM(i)}
                onMouseEnter={(e) => { if (e.nativeEvent instanceof MouseEvent && matchMedia("(pointer:fine)").matches) setM(i); }}
              >
                <span className="n">{String(i + 1).padStart(2, "0")}</span>
                <h3>{it.name}</h3>
              </button>
            ))}
          </div>
          <div className="sw-mpanel" aria-live="polite">
            <p className="sw-lede">{mode.lede}</p>
            <ul className="sw-points">{mode.points.map((p) => <li key={p}>{p}</li>)}</ul>
            <div className="sw-demo">{demo}</div>
          </div>
        </div>
        <div className="sw-sec-action">
          <SwButton variant="link" href={studioHref}>{modes.linkLabel}</SwButton>
        </div>
      </Reveal>
    </section>
  );
}
