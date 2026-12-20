import type { ElementType } from "react";

interface Props {
  text: string;
  as?: ElementType;
  className?: string;
}

/**
 * Headline whose letters rise into place. It animates when an ancestor has data-in="true"
 * (scenes get it from SceneStage, sections from <Reveal>). Server-renderable: no state.
 * Screen readers get the full sentence through aria-label; the split letters are hidden.
 */
export function KineticText({ text, as: Tag = "h2", className }: Props) {
  let i = 0;
  const lines = text.split("\n");
  return (
    <Tag className={className} aria-label={text.replace(/\n/g, " ")}>
      {lines.map((line, li) => {
        const words = line.split(" ");
        return (
          <span key={li}>
            {words.map((word, wi) => (
              <span key={wi}>
                <span className="sw-w" aria-hidden="true">
                  {[...word].map((ch, ci) => (
                    <span key={ci} className="sw-c" style={{ ["--i" as string]: i++ }}>
                      {ch}
                    </span>
                  ))}
                </span>
                {wi < words.length - 1 ? " " : null}
              </span>
            ))}
            {li < lines.length - 1 && <br />}
          </span>
        );
      })}
    </Tag>
  );
}
