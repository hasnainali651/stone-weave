"use client";

import { useEffect, useRef, useState } from "react";
import { typedPrompts } from "@/lib/stoneweave/site";

/** The sentence that "becomes a plan": types one example prompt each time its scene becomes active. */
export function TypedPrompt({ active, reducedMotion }: { active: boolean; reducedMotion: boolean }) {
  const [text, setText] = useState("");
  const visit = useRef(-1);
  useEffect(() => {
    if (!active) return;
    visit.current = (visit.current + 1) % typedPrompts.length;
    const full = typedPrompts[visit.current];
    if (reducedMotion) { setText(full); return; }
    let n = 0;
    setText("");
    const id = setInterval(() => {
      setText(full.slice(0, ++n));
      if (n >= full.length) clearInterval(id);
    }, 32);
    return () => clearInterval(id);
  }, [active, reducedMotion]);
  return (
    <div className="sw-prompt sw-fade" aria-live="polite">
      <span>{text}</span><i />
    </div>
  );
}
