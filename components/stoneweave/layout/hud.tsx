import { scenes } from "@/lib/stoneweave/site";

/** Bottom bar: where you are in the story (left). */
export function Hud({ index }: { index: number }) {
  const n = String(index + 1).padStart(2, "0");
  const label = scenes[index]?.label ?? "";
  return (
    <div className="sw-hud">
      <div className="sw-hud-inner">
        <span className="sw-hud-count">{n} / {String(scenes.length).padStart(2, "0")} · {label}</span>
      </div>
    </div>
  );
}

/** Scroll hint: only visible on the first scene (opacity is driven by --sw-hint). */
export function ScrollHint() {
  return (
    <div className="sw-hint" aria-hidden="true">
      <i />
    </div>
  );
}
