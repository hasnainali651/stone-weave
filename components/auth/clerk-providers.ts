import type { OAuthStrategy } from "@clerk/shared/types";
import type { EnvironmentResource } from "@clerk/shared/types";

export interface ClerkSocialProviderOption {
  strategy: OAuthStrategy;
  name: string;
  logoUrl: string | null;
}

export interface ClerkAuthCapabilities {
  socialProviders: ClerkSocialProviderOption[];
  emailEnabled: boolean;
  passwordEnabled: boolean;
  passwordRequired: boolean;
  emailCodeEnabled: boolean;
  usernameEnabled: boolean;
  usernameRequired: boolean;
  firstNameEnabled: boolean;
  firstNameRequired: boolean;
  lastNameEnabled: boolean;
  lastNameRequired: boolean;
  legalConsentEnabled: boolean;
  passkeySignInEnabled: boolean;
  enterpriseSsoEnabled: boolean;
  passwordMinLength: number;
  passwordRequireUpper: boolean;
  passwordRequireLower: boolean;
  passwordRequireNumber: boolean;
  passwordRequireSpecial: boolean;
}

const DEFAULT_CAPABILITIES: ClerkAuthCapabilities = {
  socialProviders: [],
  emailEnabled: true,
  passwordEnabled: true,
  passwordRequired: true,
  emailCodeEnabled: true,
  usernameEnabled: false,
  usernameRequired: false,
  firstNameEnabled: true,
  firstNameRequired: false,
  lastNameEnabled: true,
  lastNameRequired: false,
  legalConsentEnabled: false,
  passkeySignInEnabled: false,
  enterpriseSsoEnabled: false,
  passwordMinLength: 8,
  passwordRequireUpper: false,
  passwordRequireLower: false,
  passwordRequireNumber: false,
  passwordRequireSpecial: false,
};

const STRATEGY_DISPLAY_NAMES: Record<string, string> = {
  oauth_google: "Google",
  oauth_github: "GitHub",
  oauth_apple: "Apple",
  oauth_microsoft: "Microsoft",
  oauth_discord: "Discord",
  oauth_gitlab: "GitLab",
  oauth_linkedin: "LinkedIn",
  oauth_linkedin_oidc: "LinkedIn",
  oauth_x: "X",
  oauth_twitter: "X",
  oauth_vercel: "Vercel",
  oauth_slack: "Slack",
  oauth_notion: "Notion",
  oauth_linear: "Linear",
  oauth_facebook: "Facebook",
};

export function formatProviderName(strategy: string, rawName?: string | null): string {
  if (rawName && rawName.trim().length > 0) return rawName.trim();
  if (STRATEGY_DISPLAY_NAMES[strategy]) return STRATEGY_DISPLAY_NAMES[strategy];
  return strategy
    .replace(/^oauth_(custom_)?/, "")
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

/**
 * Extracts enabled authentication capabilities from Clerk's loaded client environment.
 * Falls back safely to email + password when environment metadata isn't available yet.
 */
export function readClerkAuthCapabilities(
  clerk: unknown,
): ClerkAuthCapabilities {
  const env = (clerk as { __internal_environment?: EnvironmentResource } | null | undefined)
    ?.__internal_environment;
  const settings = env?.userSettings;
  if (!settings) return DEFAULT_CAPABILITIES;

  const strategies =
    settings.authenticatableSocialStrategies?.length
      ? settings.authenticatableSocialStrategies
      : settings.socialProviderStrategies ?? [];

  const seen = new Set<string>();
  const socialProviders: ClerkSocialProviderOption[] = [];
  for (const strategy of strategies) {
    if (!strategy || seen.has(strategy)) continue;
    const entry = settings.social?.[strategy];
    if (entry && (!entry.enabled || entry.authenticatable === false)) continue;
    seen.add(strategy);
    socialProviders.push({
      strategy,
      name: formatProviderName(strategy, entry?.name),
      logoUrl: entry?.logo_url ?? null,
    });
  }

  // Also include any social entry marked enabled+authenticatable that might not be in the array
  if (settings.social) {
    for (const [key, entry] of Object.entries(settings.social)) {
      if (!entry || !entry.enabled || !entry.authenticatable) continue;
      const strat = (entry.strategy || key) as OAuthStrategy;
      if (seen.has(strat)) continue;
      seen.add(strat);
      socialProviders.push({
        strategy: strat,
        name: formatProviderName(strat, entry.name),
        logoUrl: entry.logo_url ?? null,
      });
    }
  }

  const attrs = settings.attributes;
  const emailAttr = attrs?.email_address;
  const passwordAttr = attrs?.password;
  const usernameAttr = attrs?.username;
  const firstNameAttr = attrs?.first_name;
  const lastNameAttr = attrs?.last_name;
  const pwdSettings = settings.passwordSettings;

  const firstFactors = emailAttr?.first_factors ?? [];
  const verifications = emailAttr?.verifications ?? [];

  return {
    socialProviders,
    emailEnabled: emailAttr?.enabled ?? true,
    passwordEnabled: passwordAttr?.enabled ?? true,
    passwordRequired: passwordAttr?.required ?? false,
    emailCodeEnabled:
      firstFactors.includes("email_code") ||
      verifications.includes("email_code") ||
      emailAttr?.verify_at_sign_up === true,
    usernameEnabled: usernameAttr?.enabled ?? false,
    usernameRequired: usernameAttr?.required ?? false,
    firstNameEnabled: firstNameAttr?.enabled ?? true,
    firstNameRequired: firstNameAttr?.required ?? false,
    lastNameEnabled: lastNameAttr?.enabled ?? true,
    lastNameRequired: lastNameAttr?.required ?? false,
    legalConsentEnabled: settings.signUp?.legal_consent_enabled ?? false,
    passkeySignInEnabled:
      Boolean(settings.passkeySettings?.show_sign_in_button) &&
      Boolean(attrs?.passkey?.enabled),
    enterpriseSsoEnabled: Boolean(settings.enterpriseSSO?.enabled),
    passwordMinLength: Math.max(8, pwdSettings?.min_length ?? 8),
    passwordRequireUpper: Boolean(pwdSettings?.require_uppercase),
    passwordRequireLower: Boolean(pwdSettings?.require_lowercase),
    passwordRequireNumber: Boolean(pwdSettings?.require_numbers),
    passwordRequireSpecial: Boolean(pwdSettings?.require_special_char),
  };
}

export function buildSsoCallbackUrl(redirectUrl?: string): string {
  if (!redirectUrl || redirectUrl === "/dashboard") {
    return "/sso-callback";
  }
  return `/sso-callback?redirect_url=${encodeURIComponent(redirectUrl)}`;
}

export function buildAuthModeHref(
  mode: "sign-in" | "sign-up",
  redirectUrl?: string,
  prefillEmail?: string,
): string {
  const base = mode === "sign-in" ? "/sign-in" : "/sign-up";
  const params = new URLSearchParams();
  if (redirectUrl) params.set("redirect_url", redirectUrl);
  if (prefillEmail) params.set("email", prefillEmail);
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

export function splitFullName(fullName: string): {
  firstName?: string;
  lastName?: string;
} {
  const trimmed = fullName.trim();
  if (!trimmed) return {};
  const parts = trimmed.split(/\s+/);
  const firstName = parts[0];
  const lastName = parts.slice(1).join(" ");
  return {
    firstName,
    ...(lastName ? { lastName } : {}),
  };
}

export function extractClerkErrorMessage(
  error: unknown,
  fallback = "Something went wrong. Please check your details and try again.",
): string {
  if (!error) return fallback;
  if (typeof error === "string") return error;
  if (typeof error === "object") {
    const err = error as {
      longMessage?: string;
      message?: string;
      errors?: Array<{ longMessage?: string; message?: string; code?: string }>;
    };
    if (Array.isArray(err.errors) && err.errors.length > 0) {
      const first = err.errors[0];
      if (first?.longMessage) return first.longMessage;
      if (first?.message) return first.message;
    }
    if (err.longMessage) return err.longMessage;
    if (err.message) return err.message;
  }
  return fallback;
}
