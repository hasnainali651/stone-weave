"use client";

import { useCallback, useState } from "react";
import "@/styles/stoneweave.css";
import { scenes, siteConfig, type NavLink } from "@/lib/stoneweave/site";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { useSceneScroll } from "@/hooks/use-scene-scroll";
import { SwButton } from "../ui/button";
import { Loader } from "../layout/loader";
import { SiteNav } from "../layout/site-nav";
import { Hud, ScrollHint } from "../layout/hud";
import { SiteFooter } from "../layout/footer";
import { StarField } from "./star-field";
import { SceneStage } from "./scene-stage";
import { TypedPrompt } from "./typed-prompt";
import { WhySection } from "./why-section";
import { ModesSection } from "./modes-section";
import { StartSection } from "./start-section";

/**
 * The whole landing page: seven locked scenes over the star field, then Why, Modes and Start.
 * Drop it on any route:  export default function Page() { return <LandingPage /> }
 */
export function LandingPage() {
  const reducedMotion = useReducedMotion();
  const [ready, setReady] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [active, setActive] = useState(0);
  const { rawRef, smoothRef, goTo } = useSceneScroll({ scenes: scenes.length, enabled: !menuOpen, reducedMotion });

  const navigate = useCallback(
    (l: NavLink) => {
      setMenuOpen(false);
      if (l.scene !== undefined) goTo(l.scene);
      else if (l.section) document.getElementById(l.section)?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" });
    },
    [goTo, reducedMotion],
  );
  const home = useCallback(() => { setMenuOpen(false); goTo(0); }, [goTo]);
  const studio = siteConfig.links.studio;

  return (
    <div className="sw-root">
      <Loader reducedMotion={reducedMotion} onDone={() => setReady(true)} />
      <SiteNav menuOpen={menuOpen} onMenuToggle={() => setMenuOpen((o) => !o)} onHome={home} />
      <StarField stageRef={smoothRef} reducedMotion={reducedMotion} />
      <div className="sw-vig" />
      <SceneStage
        scenes={scenes}
        smoothRef={smoothRef}
        rawRef={rawRef}
        ready={ready}
        onActive={setActive}
        renderExtra={(i, slot) =>
          i === 1 && slot === "before" ? (
            <TypedPrompt active={active === 1} reducedMotion={reducedMotion} />
          ) : i === 0 && slot === "after" ? (
            <div className="sw-row sw-fade">
              <SwButton href={studio}>Open studio</SwButton>
              <SwButton variant="link" onClick={() => goTo(1)}>How it works ↓</SwButton>
            </div>
          ) : null
        }
      />
      <Hud index={active} />
      <ScrollHint />
      <WhySection onBack={() => goTo(1)} />
      <ModesSection reducedMotion={reducedMotion} studioHref={studio} />
      <StartSection studioHref={studio} />
      <SiteFooter onNavigate={navigate} />
    </div>
  );
}
