"use client";

import Link from "next/link";
import { footerLinks, siteConfig, type NavLink } from "@/lib/stoneweave/site";
import { LogoMark } from "./site-nav";

export function SiteFooter({ onNavigate }: { onNavigate: (link: NavLink) => void }) {
  return (
    <footer className="sw-footer">
      <div className="sw-inner">
        <div className="sw-cols">
          <div>
            <div className="sw-logo" style={{ marginBottom: 10 }}>
              <LogoMark />
              {siteConfig.name}
            </div>
            <div style={{ color: "var(--sw-mute)", maxWidth: "34ch" }}>{siteConfig.tagline}</div>
          </div>

          <div className="sw-footer-nav">
            <div className="sw-footer-col">
              <div className="sw-mono sw-footer-col-title">Overview</div>
              {footerLinks.map((l) => (
                <button key={l.label} type="button" onClick={() => onNavigate(l)}>
                  {l.label}
                </button>
              ))}
            </div>
            <div className="sw-footer-col">
              <div className="sw-mono sw-footer-col-title">Platform</div>
              <Link href={siteConfig.links.studio}>Open studio</Link>
              <Link href={siteConfig.links.pricing}>Pricing</Link>
              <Link href={siteConfig.links.signIn}>Sign in</Link>
              <Link href={siteConfig.links.signUp}>Create account</Link>
            </div>
          </div>
        </div>

        <div className="sw-footer-bottom">
          <div className="sw-caption">© {siteConfig.year} {siteConfig.name}</div>
          <div className="sw-caption">Typed React &amp; Next.js source export</div>
        </div>
      </div>
    </footer>
  );
}
