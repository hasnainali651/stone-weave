import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import axe from "axe-core";

const mockReplace = vi.fn();
const mockSignIn = {
  status: "needs_identifier",
  supportedFirstFactors: [],
  supportedSecondFactors: [],
  isTransferable: false,
  firstFactorVerification: { error: null },
  password: vi.fn(),
  emailCode: {
    sendCode: vi.fn(),
    verifyCode: vi.fn(),
  },
  resetPasswordEmailCode: {
    sendCode: vi.fn(),
    verifyCode: vi.fn(),
    submitPassword: vi.fn(),
  },
  mfa: {
    sendEmailCode: vi.fn(),
    verifyEmailCode: vi.fn(),
    sendPhoneCode: vi.fn(),
    verifyPhoneCode: vi.fn(),
    verifyTOTP: vi.fn(),
    verifyBackupCode: vi.fn(),
    passkey: vi.fn(),
  },
  sso: vi.fn(),
  passkey: vi.fn(),
  create: vi.fn(),
  finalize: vi.fn(),
  reset: vi.fn(),
};

const mockSignUp = {
  status: "missing_requirements",
  emailAddress: null as string | null,
  missingFields: [] as string[],
  unverifiedFields: [] as string[],
  isTransferable: false,
  verifications: {
    externalAccount: { status: "", error: null },
    sendEmailCode: vi.fn(),
    verifyEmailCode: vi.fn(),
  },
  password: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  sso: vi.fn(),
  finalize: vi.fn(),
  reset: vi.fn(),
};

const mockClerk = {
  loaded: true,
  __internal_environment: {
    userSettings: {
      authenticatableSocialStrategies: ["oauth_google", "oauth_github", "oauth_discord"],
      socialProviderStrategies: ["oauth_google", "oauth_github", "oauth_discord"],
      social: {
        oauth_google: {
          enabled: true,
          required: false,
          authenticatable: true,
          strategy: "oauth_google",
          name: "Google",
          logo_url: null,
        },
        oauth_github: {
          enabled: true,
          required: false,
          authenticatable: true,
          strategy: "oauth_github",
          name: "GitHub",
          logo_url: null,
        },
        oauth_discord: {
          enabled: true,
          required: false,
          authenticatable: true,
          strategy: "oauth_discord",
          name: "Discord",
          logo_url: null,
        },
      },
      attributes: {
        email_address: {
          enabled: true,
          required: true,
          verifications: ["email_code"],
          first_factors: ["email_code"],
          second_factors: [],
          verify_at_sign_up: true,
        },
        password: { enabled: true, required: true },
        first_name: { enabled: true, required: false },
        last_name: { enabled: true, required: false },
        username: { enabled: false, required: false },
        passkey: { enabled: true, required: false },
      },
      passwordSettings: {
        min_length: 8,
        require_uppercase: false,
        require_lowercase: false,
        require_numbers: false,
        require_special_char: false,
      },
      passkeySettings: {
        allow_autofill: true,
        show_sign_in_button: true,
      },
      enterpriseSSO: {
        enabled: true,
      },
      signUp: {
        legal_consent_enabled: false,
      },
    },
  },
};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(""),
  usePathname: () => "/sign-in",
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@clerk/nextjs", () => ({
  ClerkFailed: () => null,
  useClerk: () => mockClerk,
  useSignIn: () => ({
    signIn: mockSignIn,
    errors: { fields: {}, raw: null, global: null },
    fetchStatus: "idle",
  }),
  useSignUp: () => ({
    signUp: mockSignUp,
    errors: { fields: {}, raw: null, global: null },
    fetchStatus: "idle",
  }),
  useAuth: () => ({ userId: null, isLoaded: true }),
  HandleSSOCallback: () => <div data-testid="handle-sso-callback" />,
}));

import { CustomAuthForm } from "@/components/auth/custom-auth-form";
import {
  buildSsoCallbackUrl,
  readClerkAuthCapabilities,
  splitFullName,
} from "@/components/auth/clerk-providers";
import { sanitizeAndValidateRedirectUrl } from "@/lib/utils";

beforeEach(() => {
  vi.clearAllMocks();
  mockClerk.loaded = true;
  mockSignIn.status = "needs_identifier";
  mockSignUp.status = "missing_requirements";
  mockSignUp.unverifiedFields = [];
  mockSignUp.missingFields = [];
  mockSignUp.emailAddress = null;
});

afterEach(() => {
  cleanup();
});

describe("CustomAuthForm and Clerk provider helpers", () => {
  it("extracts enabled Clerk providers and auth capabilities from environment", () => {
    const caps = readClerkAuthCapabilities(mockClerk);
    expect(caps.socialProviders.map((p) => p.strategy)).toEqual([
      "oauth_google",
      "oauth_github",
      "oauth_discord",
    ]);
    expect(caps.emailEnabled).toBe(true);
    expect(caps.passkeySignInEnabled).toBe(true);
    expect(caps.enterpriseSsoEnabled).toBe(true);
    expect(caps.passwordMinLength).toBe(8);
  });

  it("blocks /sso-callback redirect loops and builds clean callback URLs", () => {
    expect(sanitizeAndValidateRedirectUrl("/sso-callback")).toBeUndefined();
    expect(
      sanitizeAndValidateRedirectUrl("/sign-in?redirect_url=%2Fproject%2Fabc"),
    ).toBe("/project/abc");
    expect(buildSsoCallbackUrl(undefined)).toBe("/sso-callback");
    expect(buildSsoCallbackUrl("/project/abc")).toBe(
      "/sso-callback?redirect_url=%2Fproject%2Fabc",
    );
    expect(splitFullName("Ada Lovelace Byron")).toEqual({
      firstName: "Ada",
      lastName: "Lovelace Byron",
    });
  });

  it("renders sign-in with Clerk OAuth providers, Passkey, Enterprise SSO, and Email modes", async () => {
    const { container } = render(
      <CustomAuthForm type="sign-in" redirectUrl="/project/123" />,
    );

    expect(
      screen.getByRole("heading", { name: "Sign in to StoneWeave" }),
    ).toBeInTheDocument();

    // Providers rendered
    expect(screen.getByRole("button", { name: "Google" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "GitHub" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Discord" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Continue with passkey" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Continue with Enterprise SSO" }),
    ).toBeInTheDocument();

    // Email attributes follow autofill & accessibility rules
    const emailInput = screen.getByLabelText("Email address");
    const passwordInput = screen.getByLabelText("Password");
    expect(emailInput).toHaveAttribute("type", "email");
    expect(emailInput).toHaveAttribute("autocomplete", "username");
    expect(emailInput).toHaveAttribute("spellcheck", "false");
    expect(emailInput).toHaveAttribute("aria-invalid", "false");
    expect(passwordInput).toHaveAttribute("type", "password");
    expect(passwordInput).toHaveAttribute("autocomplete", "current-password");

    // Password toggle works and updates aria-pressed
    const toggleBtn = screen.getByRole("button", { name: "Show password" });
    expect(toggleBtn).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(toggleBtn);
    expect(passwordInput).toHaveAttribute("type", "text");
    expect(
      screen.getByRole("button", { name: "Hide password" }),
    ).toHaveAttribute("aria-pressed", "true");

    // Passes axe-core accessibility check
    const results = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(results.violations).toEqual([]);
  });

  it("triggers Clerk OAuth SSO sign-in with sanitized redirect and callback URL", async () => {
    mockSignIn.sso.mockResolvedValueOnce({ error: null });
    render(<CustomAuthForm type="sign-in" redirectUrl="/project/123" />);

    fireEvent.click(screen.getByRole("button", { name: "GitHub" }));

    await waitFor(() => {
      expect(mockSignIn.sso).toHaveBeenCalledWith({
        strategy: "oauth_github",
        redirectUrl: "/project/123",
        redirectCallbackUrl: "/sso-callback?redirect_url=%2Fproject%2F123",
      });
    });
  });

  it("completes Email + Password sign-in and finalizes session", async () => {
    mockSignIn.password.mockImplementationOnce(async () => {
      mockSignIn.status = "complete";
      return { error: null };
    });
    mockSignIn.finalize.mockImplementationOnce(async ({ navigate }) => {
      await navigate({ decorateUrl: (u: string) => u });
      return { error: null };
    });

    render(<CustomAuthForm type="sign-in" redirectUrl="/dashboard" />);

    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "creator@stoneweave.example" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "correct-horse-battery" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in to studio" }));

    await waitFor(() => {
      expect(mockSignIn.password).toHaveBeenCalledWith({
        identifier: "creator@stoneweave.example",
        password: "correct-horse-battery",
      });
      expect(mockSignIn.finalize).toHaveBeenCalled();
      expect(mockReplace).toHaveBeenCalledWith("/dashboard");
    });
  });

  it("supports passwordless Email code sign-in flow", async () => {
    mockSignIn.emailCode.sendCode.mockResolvedValueOnce({ error: null });
    mockSignIn.emailCode.verifyCode.mockImplementationOnce(async () => {
      mockSignIn.status = "complete";
      return { error: null };
    });
    mockSignIn.finalize.mockResolvedValueOnce({ error: null });

    render(<CustomAuthForm type="sign-in" />);

    fireEvent.click(screen.getByRole("button", { name: "Email code" }));
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "otp@stoneweave.example" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send sign-in code" }));

    await waitFor(() => {
      expect(mockSignIn.emailCode.sendCode).toHaveBeenCalledWith({
        emailAddress: "otp@stoneweave.example",
      });
      expect(
        screen.getByRole("heading", { name: "Check your email" }),
      ).toBeInTheDocument();
    });

    const otpInput = screen.getByLabelText("Verification code");
    expect(otpInput).toHaveAttribute("autocomplete", "one-time-code");
    expect(otpInput).toHaveAttribute("inputmode", "numeric");

    fireEvent.change(otpInput, { target: { value: "482910" } });
    fireEvent.click(
      screen.getByRole("button", { name: "Verify and sign in" }),
    );

    await waitFor(() => {
      expect(mockSignIn.emailCode.verifyCode).toHaveBeenCalledWith({
        code: "482910",
      });
      expect(mockSignIn.finalize).toHaveBeenCalled();
    });
  });

  it("completes Sign-Up with email verification code and mounts #clerk-captcha", async () => {
    mockSignUp.password.mockImplementationOnce(async () => {
      mockSignUp.status = "missing_requirements";
      mockSignUp.unverifiedFields = ["email_address"];
      mockSignUp.emailAddress = "new@stoneweave.example";
      return { error: null };
    });
    mockSignUp.verifications.sendEmailCode.mockResolvedValueOnce({
      error: null,
    });
    mockSignUp.verifications.verifyEmailCode.mockImplementationOnce(
      async () => {
        mockSignUp.status = "complete";
        return { error: null };
      },
    );
    mockSignUp.finalize.mockResolvedValueOnce({ error: null });

    const { container } = render(<CustomAuthForm type="sign-up" />);

    expect(
      screen.getByRole("heading", { name: "Create your account" }),
    ).toBeInTheDocument();
    expect(container.querySelector("#clerk-captcha")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toHaveAttribute(
      "autocomplete",
      "new-password",
    );

    fireEvent.change(screen.getByLabelText("Full name (optional)"), {
      target: { value: "Ada Lovelace" },
    });
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "new@stoneweave.example" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "StrongPass123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => {
      expect(mockSignUp.password).toHaveBeenCalledWith({
        emailAddress: "new@stoneweave.example",
        password: "StrongPass123!",
        firstName: "Ada",
        lastName: "Lovelace",
      });
      expect(mockSignUp.verifications.sendEmailCode).toHaveBeenCalled();
      expect(
        screen.getByRole("heading", { name: "Check your email" }),
      ).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText("Verification code"), {
      target: { value: "918273" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Verify and create account" }),
    );

    await waitFor(() => {
      expect(mockSignUp.verifications.verifyEmailCode).toHaveBeenCalledWith({
        code: "918273",
      });
      expect(mockSignUp.finalize).toHaveBeenCalled();
    });
  });

  it("focuses first invalid input and exposes aria-invalid after submit with invalid values", () => {
    render(<CustomAuthForm type="sign-in" />);

    const emailInput = screen.getByLabelText("Email address");
    expect(emailInput).toHaveAttribute("aria-invalid", "false");

    fireEvent.click(screen.getByRole("button", { name: "Sign in to studio" }));

    expect(emailInput).toHaveAttribute("aria-invalid", "true");
    expect(document.activeElement).toBe(emailInput);
    expect(screen.getByText("Enter a valid email address.")).toBeInTheDocument();
  });
});
