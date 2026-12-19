import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type Variant = "solid" | "link" | "quiet";

interface Common {
  variant?: Variant;
  className?: string;
  children: ReactNode;
}
type AsLink = Common & { href: string } & Omit<ComponentProps<"a">, "href" | "className" | "children">;
type AsButton = Common & { href?: undefined } & Omit<ComponentProps<"button">, "className" | "children">;

const cls = (v: Variant) => (v === "solid" ? "sw-btn" : v === "quiet" ? "sw-link sw-link--quiet" : "sw-link");

/**
 * The only two action styles on the page:
 *   solid  white pill, one per view, the main action
 *   link   mono uppercase with an underline, for everything secondary
 * Renders a Next <Link> for internal hrefs, a plain <a> for external ones, a <button> otherwise.
 */
export function SwButton(props: AsLink | AsButton) {
  const { variant = "solid", className = "", children, ...rest } = props;
  const c = `${cls(variant)} ${className}`.trim();
  if ("href" in rest && rest.href) {
    const { href, ...a } = rest as ComponentProps<"a"> & { href: string };
    return /^(https?:|mailto:)/.test(href) ? (
      <a href={href} className={c} {...a}>{children}</a>
    ) : (
      <Link href={href} className={c} {...a}>{children}</Link>
    );
  }
  return (
    <button type="button" className={c} {...(rest as ComponentProps<"button">)}>
      {children}
    </button>
  );
}
