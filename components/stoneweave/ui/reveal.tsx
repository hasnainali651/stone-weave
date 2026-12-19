"use client";

import { useEffect, useRef, useState, type ElementType, type ReactNode } from "react";

/** Sets data-in="true" once the element scrolls into view, which starts KineticText and .sw-fade inside it. */
export function Reveal({ as: Tag = "div", className, children, id }: { as?: ElementType; className?: string; children: ReactNode; id?: string }) {
  const ref = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && (setSeen(true), io.disconnect())),
      { rootMargin: "0px 0px -12% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref} id={id} className={className} data-in={seen ? "true" : "false"}>
      {children}
    </Tag>
  );
}
