"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useClerk, useUser } from "@clerk/nextjs";
import { siteConfig } from "@/lib/stoneweave/site";
import { SwLogo } from "../brand";

/** Logo mark: two thread lines. Inherits colour from the text around it. */
export function LogoMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M3 8c5-5 13 5 18 0M3 16c5-5 13 5 18 0" />
    </svg>
  );
}

interface Props {
  menuOpen: boolean;
  onMenuToggle: () => void;
  onHome: () => void;
}

/** Top bar (logo, pricing, auth controls / avatar dropdown) plus the mobile menu. */
export function SiteNav({ menuOpen, onMenuToggle, onHome }: Props) {
  const { isLoaded, isSignedIn, user } = useUser();
  const { signOut } = useClerk();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!dropdownOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDropdownOpen(false);
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [dropdownOpen]);

  const initials =
    (user?.firstName?.[0] ?? "") + (user?.lastName?.[0] ?? "") ||
    user?.primaryEmailAddress?.emailAddress?.[0] ||
    "U";

  return (
    <>
      <div className="sw-safe-top" />
      <header className="sw-nav">
        <div className="sw-nav-inner">
          <Link href="/" className="sw-logo" onClick={(e) => { e.preventDefault(); onHome(); }}>
            <SwLogo height={24} />
          </Link>
          <nav className="sw-links" aria-label="Primary">
            <Link href={siteConfig.links.pricing} className="sw-nav-link">
              Pricing
            </Link>
            {isLoaded && isSignedIn ? (
              <div className="sw-user-wrap" ref={dropdownRef}>
                <button
                  type="button"
                  className="sw-avatar-btn"
                  aria-label="Account menu"
                  aria-expanded={dropdownOpen}
                  aria-haspopup="menu"
                  onClick={() => setDropdownOpen((o) => !o)}
                >
                  {user?.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={user.imageUrl} alt={user.fullName ?? "User avatar"} />
                  ) : (
                    <span className="sw-avatar-fallback">{initials}</span>
                  )}
                </button>
                {dropdownOpen ? (
                  <div className="sw-dropdown" role="menu">
                    <Link
                      href={siteConfig.links.studio}
                      role="menuitem"
                      onClick={() => setDropdownOpen(false)}
                    >
                      Dashboard
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setDropdownOpen(false);
                        void signOut({ redirectUrl: "/" });
                      }}
                    >
                      Log out
                    </button>
                  </div>
                ) : null}
              </div>
            ) : isLoaded ? (
              <>
                <Link href={siteConfig.links.signIn} className="sw-btn--outline">
                  Log in
                </Link>
                <Link href={siteConfig.links.signUp} className="sw-btn">
                  Sign up
                </Link>
              </>
            ) : (
              <span className="sw-nav-placeholder" aria-hidden="true" />
            )}
          </nav>
          <button className="sw-menubtn" type="button" aria-expanded={menuOpen} aria-controls="sw-menu" onClick={onMenuToggle}>
            {menuOpen ? "Close" : "Menu"}
          </button>
        </div>
      </header>
      <nav className="sw-menu" id="sw-menu" data-open={menuOpen} aria-label="Site" aria-hidden={!menuOpen}>
        <Link href={siteConfig.links.pricing} tabIndex={menuOpen ? 0 : -1} onClick={onMenuToggle}>
          Pricing
        </Link>
        {isLoaded && isSignedIn ? (
          <>
            <Link href={siteConfig.links.studio} tabIndex={menuOpen ? 0 : -1} onClick={onMenuToggle}>
              Dashboard
            </Link>
            <button
              type="button"
              tabIndex={menuOpen ? 0 : -1}
              onClick={() => {
                onMenuToggle();
                void signOut({ redirectUrl: "/" });
              }}
            >
              Log out
            </button>
          </>
        ) : isLoaded ? (
          <>
            <Link href={siteConfig.links.signIn} tabIndex={menuOpen ? 0 : -1} onClick={onMenuToggle}>
              Log in
            </Link>
            <Link href={siteConfig.links.signUp} tabIndex={menuOpen ? 0 : -1} onClick={onMenuToggle}>
              Sign up
            </Link>
          </>
        ) : null}
      </nav>
    </>
  );
}
