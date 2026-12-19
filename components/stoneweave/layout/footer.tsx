"use client";

import { footerLinks, siteConfig, type NavLink } from "@/lib/stoneweave/site";

export function SiteFooter({ onNavigate }: { onNavigate: (link: NavLink) => void }) {
  return (
    <footer className="sw-footer">
      <div className="sw-inner">
        <div className="sw-cols">
          <div>
            <div className="sw-logo" style={{ marginBottom: 10 }}>{siteConfig.name}</div>
            <div style={{ color: "var(--sw-mute)", maxWidth: "34ch" }}>{siteConfig.tagline}</div>
          </div>
          <div>
            {footerLinks.map((l) => (
              <button key={l.label} type="button" onClick={() => onNavigate(l)}>{l.label}</button>
            ))}
          </div>
        </div>
        <div className="sw-caption" style={{ marginTop: 36 }}>© {siteConfig.year} {siteConfig.name}</div>
      </div>
    </footer>
  );
}
