"use client";

import React, {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ClerkFailed, useClerk, useSignIn, useSignUp } from "@clerk/nextjs";
import type { OAuthStrategy } from "@clerk/shared/types";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
} from "lucide-react";
import { AuthShell } from "./auth-shell";
import { ProviderIcon } from "./provider-icons";
import {
  buildAuthModeHref,
  buildSsoCallbackUrl,
  extractClerkErrorMessage,
  readClerkAuthCapabilities,
  splitFullName,
} from "./clerk-providers";
import { useAccessibleForm, type FieldErrors } from "./use-accessible-form";

export interface CustomAuthFormProps {
  type: "sign-in" | "sign-up";
  redirectUrl?: string;
}

type EmailMethod = "password" | "email_code";

type AuthStep =
  | "entry"
  | "verify_email_code"
  | "second_factor"
  | "forgot_request"
  | "forgot_verify"
  | "forgot_new_password"
  | "missing_requirements"
  | "enterprise_sso";

type SecondFactorKind =
  | "totp"
  | "email_code"
  | "phone_code"
  | "backup_code"
  | "passkey";

const FORM_FIELDS = [
  "fullName",
  "username",
  "email",
  "password",
  "newPassword",
  "code",
  "enterpriseEmail",
] as const;

type FormFieldName = (typeof FORM_FIELDS)[number];

const RESEND_COOLDOWN_SECONDS = 30;

function isValidEmailValue(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length > 3 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function CustomAuthForm({ type, redirectUrl }: CustomAuthFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const clerk = useClerk();
  const { signIn, errors: signInErrors, fetchStatus: signInFetchStatus } =
    useSignIn();
  const { signUp, errors: signUpErrors, fetchStatus: signUpFetchStatus } =
    useSignUp();

  const capabilities = useMemo(
    () => readClerkAuthCapabilities(clerk),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clerk, clerk.loaded],
  );

  const initialEmail = searchParams?.get("email") ?? "";
  const targetRedirect = redirectUrl ?? "/dashboard";

  const [step, setStep] = useState<AuthStep>("entry");
  const [emailMethod, setEmailMethod] = useState<EmailMethod>("password");
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [emailDraft, setEmailDraft] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [code, setCode] = useState("");
  const [enterpriseEmail, setEnterpriseEmail] = useState("");
  const [legalAccepted, setLegalAccepted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [transferSuggested, setTransferSuggested] = useState<
    "sign-in" | "sign-up" | null
  >(null);

  const email =
    emailDraft ??
    (type === "sign-up" && signUp?.emailAddress ? signUp.emailAddress : "") ??
    "";
  const resolvedEmail = email || initialEmail;
  const effectiveEmailMethod: EmailMethod =
    !capabilities.passwordEnabled && capabilities.emailCodeEnabled
      ? "email_code"
      : emailMethod;

  const effectiveSecondFactorKind: SecondFactorKind = useMemo(() => {
    const factors = signIn?.supportedSecondFactors ?? [];
    if (factors.some((f) => f.strategy === "totp")) return "totp";
    if (factors.some((f) => f.strategy === "email_code")) return "email_code";
    if (factors.some((f) => f.strategy === "phone_code")) return "phone_code";
    if (factors.some((f) => f.strategy === "backup_code")) return "backup_code";
    return "passkey";
  }, [signIn?.supportedSecondFactors]);

  const effectiveStep: AuthStep = useMemo(() => {
    if (step !== "entry") return step;
    if (type === "sign-in" && signIn) {
      if (
        signIn.status === "needs_second_factor" ||
        signIn.status === "needs_client_trust"
      ) {
        return "second_factor";
      }
      if (signIn.status === "needs_new_password") {
        return "forgot_new_password";
      }
    }
    if (type === "sign-up" && signUp?.status === "missing_requirements") {
      if (
        signUp.unverifiedFields?.includes("email_address") &&
        signUp.emailAddress
      ) {
        return "verify_email_code";
      }
      if (
        (signUp.missingFields?.length ?? 0) > 0 &&
        signUp.verifications?.externalAccount?.status === "verified"
      ) {
        return "missing_requirements";
      }
    }
    return step;
  }, [step, type, signIn, signUp]);

  const hookGlobalError =
    type === "sign-in"
      ? (signInErrors?.global?.[0] ?? signIn?.firstFactorVerification?.error)
      : (signUpErrors?.global?.[0] ?? signUp?.verifications?.externalAccount?.error);
  const effectiveGlobalError =
    globalError ??
    (hookGlobalError ? extractClerkErrorMessage(hookGlobalError) : null);

  const idPrefix = useId();
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const newPasswordRef = useRef<HTMLInputElement>(null);
  const fullNameRef = useRef<HTMLInputElement>(null);
  const usernameRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const enterpriseEmailRef = useRef<HTMLInputElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const mfaAutoSentRef = useRef(false);

  const form = useAccessibleForm<FormFieldName>(FORM_FIELDS);

  const isFetching =
    type === "sign-in"
      ? signInFetchStatus === "fetching"
      : signUpFetchStatus === "fetching";
  const isBusy = pendingAction !== null || isFetching;

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  // Send second-factor OTP once when entering email/phone MFA step
  useEffect(() => {
    if (
      type !== "sign-in" ||
      effectiveStep !== "second_factor" ||
      !signIn ||
      mfaAutoSentRef.current
    ) {
      return;
    }
    if (
      effectiveSecondFactorKind === "email_code" ||
      effectiveSecondFactorKind === "phone_code"
    ) {
      mfaAutoSentRef.current = true;
      const promise =
        effectiveSecondFactorKind === "email_code"
          ? signIn.mfa.sendEmailCode()
          : signIn.mfa.sendPhoneCode();
      void promise.then(() => {
        setResendCooldown(RESEND_COOLDOWN_SECONDS);
      });
    }
  }, [type, effectiveStep, effectiveSecondFactorKind, signIn]);

  const navigateOnSuccess = useCallback(
    async ({ decorateUrl }: { decorateUrl: (url: string) => string }) => {
      const destination = decorateUrl(targetRedirect);
      if (destination.startsWith("http")) {
        window.location.href = destination;
        return;
      }
      router.replace(destination);
    },
    [router, targetRedirect],
  );

  const finalizeSignIn = useCallback(async () => {
    if (!signIn) return;
    const { error } = await signIn.finalize({
      navigate: navigateOnSuccess,
    });
    if (error) {
      setGlobalError(extractClerkErrorMessage(error));
    }
  }, [signIn, navigateOnSuccess]);

  const finalizeSignUp = useCallback(async () => {
    if (!signUp) return;
    const { error } = await signUp.finalize({
      navigate: navigateOnSuccess,
    });
    if (error) {
      setGlobalError(extractClerkErrorMessage(error));
    }
  }, [signUp, navigateOnSuccess]);

  const buildPasswordRequirements = useCallback(() => {
    const rules: string[] = [
      `At least ${capabilities.passwordMinLength} characters`,
    ];
    if (capabilities.passwordRequireUpper) rules.push("One uppercase letter");
    if (capabilities.passwordRequireLower) rules.push("One lowercase letter");
    if (capabilities.passwordRequireNumber) rules.push("One number");
    if (capabilities.passwordRequireSpecial)
      rules.push("One special character");
    return rules;
  }, [capabilities]);

  const buildPasswordPattern = useCallback(() => {
    let lookaheads = "";
    if (capabilities.passwordRequireLower) lookaheads += "(?=.*[a-z])";
    if (capabilities.passwordRequireUpper) lookaheads += "(?=.*[A-Z])";
    if (capabilities.passwordRequireNumber) lookaheads += "(?=.*\\d)";
    if (capabilities.passwordRequireSpecial) lookaheads += "(?=.*[\\W_])";
    return `${lookaheads}.{${capabilities.passwordMinLength},}`;
  }, [capabilities]);

  const handleOAuthClick = async (strategy: OAuthStrategy) => {
    setGlobalError(null);
    setInfoMessage(null);
    setTransferSuggested(null);
    if (!clerk.loaded) {
      setGlobalError("Authentication is still initializing. Please try again.");
      return;
    }
    setPendingAction(strategy);
    try {
      const redirectCallbackUrl = buildSsoCallbackUrl(targetRedirect);
      if (type === "sign-in") {
        if (!signIn) {
          setGlobalError("Sign-in service is not ready yet.");
          return;
        }
        const { error } = await signIn.sso({
          strategy,
          redirectUrl: targetRedirect,
          redirectCallbackUrl,
        });
        if (error) setGlobalError(extractClerkErrorMessage(error));
      } else {
        if (!signUp) {
          setGlobalError("Registration service is not ready yet.");
          return;
        }
        const { error } = await signUp.sso({
          strategy,
          redirectUrl: targetRedirect,
          redirectCallbackUrl,
        });
        if (error) setGlobalError(extractClerkErrorMessage(error));
      }
    } catch (err) {
      setGlobalError(extractClerkErrorMessage(err));
    } finally {
      setPendingAction(null);
    }
  };

  const handlePasskeySignIn = async () => {
    if (!signIn) return;
    setGlobalError(null);
    setInfoMessage(null);
    setPendingAction("passkey");
    try {
      const { error } = await signIn.passkey({ flow: "discoverable" });
      if (error) {
        setGlobalError(extractClerkErrorMessage(error));
        return;
      }
      if (signIn.status === "complete") {
        await finalizeSignIn();
      }
    } catch (err) {
      setGlobalError(extractClerkErrorMessage(err));
    } finally {
      setPendingAction(null);
    }
  };

  const handleEnterpriseSsoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGlobalError(null);
    const errMsg = form.validateField(
      "enterpriseEmail",
      enterpriseEmailRef.current,
      "Work email",
      (el) =>
        !isValidEmailValue(el.value)
          ? "Enter your work email address to continue with SSO."
          : null,
    );
    if (errMsg) {
      enterpriseEmailRef.current?.focus();
      return;
    }

    setPendingAction("enterprise_sso");
    try {
      const redirectCallbackUrl = buildSsoCallbackUrl(targetRedirect);
      if (type === "sign-in" && signIn) {
        const { error } = await signIn.sso({
          strategy: "enterprise_sso",
          identifier: enterpriseEmail.trim(),
          redirectUrl: targetRedirect,
          redirectCallbackUrl,
        });
        if (error) setGlobalError(extractClerkErrorMessage(error));
      } else if (type === "sign-up" && signUp) {
        const { error } = await signUp.sso({
          strategy: "enterprise_sso",
          emailAddress: enterpriseEmail.trim(),
          redirectUrl: targetRedirect,
          redirectCallbackUrl,
        });
        if (error) setGlobalError(extractClerkErrorMessage(error));
      }
    } catch (err) {
      setGlobalError(extractClerkErrorMessage(err));
    } finally {
      setPendingAction(null);
    }
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGlobalError(null);
    setInfoMessage(null);
    setTransferSuggested(null);

    const nextErrors: FieldErrors<FormFieldName> = {};
    if (!isValidEmailValue(resolvedEmail)) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (effectiveEmailMethod === "password" && password.length === 0) {
      nextErrors.password = "Enter your password to sign in.";
    }
    if (Object.keys(nextErrors).length > 0) {
      form.setErrors(nextErrors);
      form.focusFirstInvalid(
        { email: emailRef.current, password: passwordRef.current },
        nextErrors,
      );
      return;
    }

    if (!signIn) {
      setGlobalError("Authentication is initializing. Please try again.");
      return;
    }

    setPendingAction("submit");
    try {
      if (effectiveEmailMethod === "password") {
        const { error } = await signIn.password({
          identifier: resolvedEmail.trim(),
          password,
        });
        if (error) {
          const msg = extractClerkErrorMessage(error);
          setGlobalError(msg);
          if (msg.toLowerCase().includes("couldn't find your account")) {
            setTransferSuggested("sign-up");
          }
          alertRef.current?.focus();
          return;
        }
        if (signIn.status === "complete") {
          await finalizeSignIn();
          return;
        }
        if (
          signIn.status === "needs_second_factor" ||
          signIn.status === "needs_client_trust"
        ) {
          setStep("second_factor");
          return;
        }
        if (signIn.status === "needs_new_password") {
          setStep("forgot_new_password");
          return;
        }
      } else {
        const { error } = await signIn.emailCode.sendCode({
          emailAddress: resolvedEmail.trim(),
        });
        if (error) {
          const msg = extractClerkErrorMessage(error);
          setGlobalError(msg);
          if (
            signIn.isTransferable ||
            msg.toLowerCase().includes("couldn't find your account")
          ) {
            setTransferSuggested("sign-up");
          }
          return;
        }
        setCode("");
        form.resetAll();
        setResendCooldown(RESEND_COOLDOWN_SECONDS);
        setInfoMessage(`We sent a 6-digit verification code to ${resolvedEmail.trim()}.`);
        setStep("verify_email_code");
      }
    } catch (err) {
      setGlobalError(extractClerkErrorMessage(err));
    } finally {
      setPendingAction(null);
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGlobalError(null);
    setInfoMessage(null);
    setTransferSuggested(null);

    const nextErrors: FieldErrors<FormFieldName> = {};
    if (
      (capabilities.firstNameRequired || capabilities.lastNameRequired) &&
      !fullName.trim()
    ) {
      nextErrors.fullName = "Enter your full name.";
    }
    if (capabilities.usernameRequired && !username.trim()) {
      nextErrors.username = "Choose a username.";
    }
    if (!isValidEmailValue(resolvedEmail)) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (effectiveEmailMethod === "password") {
      if (password.length < capabilities.passwordMinLength) {
        nextErrors.password = `Password must be at least ${capabilities.passwordMinLength} characters.`;
      } else if (
        passwordRef.current &&
        !passwordRef.current.validity.valid
      ) {
        nextErrors.password =
          "Password must satisfy all listed complexity requirements.";
      }
    }
    if (capabilities.legalConsentEnabled && !legalAccepted) {
      setGlobalError("Please accept the terms of service to create an account.");
    }

    if (Object.keys(nextErrors).length > 0) {
      form.setErrors(nextErrors);
      form.focusFirstInvalid(
        {
          fullName: fullNameRef.current,
          username: usernameRef.current,
          email: emailRef.current,
          password: passwordRef.current,
        },
        nextErrors,
      );
      return;
    }

    if (capabilities.legalConsentEnabled && !legalAccepted) return;

    if (!signUp) {
      setGlobalError("Registration is initializing. Please try again.");
      return;
    }

    setPendingAction("submit");
    try {
      const { firstName, lastName } = splitFullName(fullName);
      const commonParams = {
        emailAddress: resolvedEmail.trim(),
        ...(firstName && capabilities.firstNameEnabled ? { firstName } : {}),
        ...(lastName && capabilities.lastNameEnabled ? { lastName } : {}),
        ...(username.trim() && capabilities.usernameEnabled
          ? { username: username.trim() }
          : {}),
        ...(capabilities.legalConsentEnabled ? { legalAccepted } : {}),
      };

      const { error } =
        effectiveEmailMethod === "password"
          ? await signUp.password({
              ...commonParams,
              password,
            })
          : await signUp.create(commonParams);

      if (error) {
        const msg = extractClerkErrorMessage(error);
        setGlobalError(msg);
        if (
          msg.toLowerCase().includes("already") ||
          msg.toLowerCase().includes("taken")
        ) {
          setTransferSuggested("sign-in");
        }
        return;
      }

      if (signUp.status === "complete") {
        await finalizeSignUp();
        return;
      }

      if (signUp.status === "missing_requirements") {
        if (signUp.unverifiedFields?.includes("email_address")) {
          const sendRes = await signUp.verifications.sendEmailCode();
          if (sendRes.error) {
            setGlobalError(extractClerkErrorMessage(sendRes.error));
            return;
          }
          setCode("");
          form.resetAll();
          setResendCooldown(RESEND_COOLDOWN_SECONDS);
          setInfoMessage(
            `Enter the 6-digit verification code sent to ${resolvedEmail.trim()}.`,
          );
          setStep("verify_email_code");
          return;
        }
        if ((signUp.missingFields?.length ?? 0) > 0) {
          setStep("missing_requirements");
        }
      }
    } catch (err) {
      setGlobalError(extractClerkErrorMessage(err));
    } finally {
      setPendingAction(null);
    }
  };

  const handleVerifyEmailCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setGlobalError(null);
    const trimmedCode = code.trim();
    if (!trimmedCode || trimmedCode.length < 4) {
      form.setErrors({ code: "Enter the verification code from your email." });
      codeRef.current?.focus();
      return;
    }

    setPendingAction("verify_code");
    try {
      if (type === "sign-in" && signIn) {
        const { error } = await signIn.emailCode.verifyCode({
          code: trimmedCode,
        });
        if (error) {
          setGlobalError(extractClerkErrorMessage(error));
          return;
        }
        if (signIn.status === "complete") {
          await finalizeSignIn();
          return;
        }
        if (
          signIn.status === "needs_second_factor" ||
          signIn.status === "needs_client_trust"
        ) {
          setCode("");
          setStep("second_factor");
        }
      } else if (type === "sign-up" && signUp) {
        const { error } = await signUp.verifications.verifyEmailCode({
          code: trimmedCode,
        });
        if (error) {
          setGlobalError(extractClerkErrorMessage(error));
          return;
        }
        if (signUp.status === "complete") {
          await finalizeSignUp();
          return;
        }
        if ((signUp.missingFields?.length ?? 0) > 0) {
          setStep("missing_requirements");
        }
      }
    } catch (err) {
      setGlobalError(extractClerkErrorMessage(err));
    } finally {
      setPendingAction(null);
    }
  };

  const handleResendEmailCode = async () => {
    if (resendCooldown > 0) return;
    setGlobalError(null);
    setPendingAction("resend");
    try {
      if (type === "sign-in" && signIn) {
        const { error } = await signIn.emailCode.sendCode();
        if (error) {
          setGlobalError(extractClerkErrorMessage(error));
          return;
        }
      } else if (type === "sign-up" && signUp) {
        const { error } = await signUp.verifications.sendEmailCode();
        if (error) {
          setGlobalError(extractClerkErrorMessage(error));
          return;
        }
      }
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      setInfoMessage(`Sent a fresh code to ${resolvedEmail.trim()}.`);
    } catch (err) {
      setGlobalError(extractClerkErrorMessage(err));
    } finally {
      setPendingAction(null);
    }
  };

  const handleSecondFactorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signIn) return;
    setGlobalError(null);
    const trimmedCode = code.trim();
    if (effectiveSecondFactorKind !== "passkey" && !trimmedCode) {
      form.setErrors({ code: "Enter your verification code." });
      codeRef.current?.focus();
      return;
    }

    setPendingAction("mfa");
    try {
      let result: { error: unknown };
      switch (effectiveSecondFactorKind) {
        case "totp":
          result = await signIn.mfa.verifyTOTP({ code: trimmedCode });
          break;
        case "backup_code":
          result = await signIn.mfa.verifyBackupCode({ code: trimmedCode });
          break;
        case "phone_code":
          result = await signIn.mfa.verifyPhoneCode({ code: trimmedCode });
          break;
        case "passkey":
          result = await signIn.mfa.passkey();
          break;
        case "email_code":
        default:
          result = await signIn.mfa.verifyEmailCode({ code: trimmedCode });
          break;
      }

      if (result.error) {
        setGlobalError(extractClerkErrorMessage(result.error));
        return;
      }
      if (signIn.status === "complete") {
        await finalizeSignIn();
      }
    } catch (err) {
      setGlobalError(extractClerkErrorMessage(err));
    } finally {
      setPendingAction(null);
    }
  };

  const handleForgotRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setGlobalError(null);
    if (!isValidEmailValue(resolvedEmail)) {
      form.setErrors({ email: "Enter the email address for your account." });
      emailRef.current?.focus();
      return;
    }
    if (!signIn) return;

    setPendingAction("forgot_send");
    try {
      const created = await signIn.create({ identifier: resolvedEmail.trim() });
      if (created.error) {
        setGlobalError(extractClerkErrorMessage(created.error));
        return;
      }
      const sent = await signIn.resetPasswordEmailCode.sendCode();
      if (sent.error) {
        setGlobalError(extractClerkErrorMessage(sent.error));
        return;
      }
      setCode("");
      form.resetAll();
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      setInfoMessage(`Sent a password reset code to ${resolvedEmail.trim()}.`);
      setStep("forgot_verify");
    } catch (err) {
      setGlobalError(extractClerkErrorMessage(err));
    } finally {
      setPendingAction(null);
    }
  };

  const handleForgotVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signIn) return;
    setGlobalError(null);
    if (!code.trim()) {
      form.setErrors({ code: "Enter the reset code from your email." });
      codeRef.current?.focus();
      return;
    }
    setPendingAction("forgot_verify");
    try {
      const { error } = await signIn.resetPasswordEmailCode.verifyCode({
        code: code.trim(),
      });
      if (error) {
        setGlobalError(extractClerkErrorMessage(error));
        return;
      }
      setInfoMessage("Code verified. Choose a new password below.");
      setStep("forgot_new_password");
    } catch (err) {
      setGlobalError(extractClerkErrorMessage(err));
    } finally {
      setPendingAction(null);
    }
  };

  const handleForgotNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signIn) return;
    setGlobalError(null);
    if (newPassword.length < capabilities.passwordMinLength) {
      form.setErrors({
        newPassword: `Password must be at least ${capabilities.passwordMinLength} characters.`,
      });
      newPasswordRef.current?.focus();
      return;
    }
    setPendingAction("forgot_submit");
    try {
      const { error } = await signIn.resetPasswordEmailCode.submitPassword({
        password: newPassword,
      });
      if (error) {
        setGlobalError(extractClerkErrorMessage(error));
        return;
      }
      if (signIn.status === "complete") {
        await finalizeSignIn();
      }
    } catch (err) {
      setGlobalError(extractClerkErrorMessage(err));
    } finally {
      setPendingAction(null);
    }
  };

  const handleMissingRequirementsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signUp) return;
    setGlobalError(null);
    const missing = signUp.missingFields ?? [];
    const nextErrors: FieldErrors<FormFieldName> = {};
    if (
      (missing.includes("first_name") || missing.includes("last_name")) &&
      !fullName.trim()
    ) {
      nextErrors.fullName = "Enter your full name to finish setup.";
    }
    if (missing.includes("username") && !username.trim()) {
      nextErrors.username = "Choose a username to finish setup.";
    }
    if (Object.keys(nextErrors).length > 0) {
      form.setErrors(nextErrors);
      form.focusFirstInvalid(
        { fullName: fullNameRef.current, username: usernameRef.current },
        nextErrors,
      );
      return;
    }
    if (missing.includes("legal_accepted") && !legalAccepted) {
      setGlobalError("Please accept the terms to finish creating your account.");
      return;
    }

    setPendingAction("missing");
    try {
      const { firstName, lastName } = splitFullName(fullName);
      const { error } = await signUp.update({
        ...(firstName ? { firstName } : {}),
        ...(lastName ? { lastName } : {}),
        ...(username.trim() ? { username: username.trim() } : {}),
        ...(missing.includes("legal_accepted") ? { legalAccepted } : {}),
      });
      if (error) {
        setGlobalError(extractClerkErrorMessage(error));
        return;
      }
      if (signUp.status === "complete") {
        await finalizeSignUp();
      } else if (signUp.unverifiedFields?.includes("email_address")) {
        await signUp.verifications.sendEmailCode();
        setStep("verify_email_code");
      }
    } catch (err) {
      setGlobalError(extractClerkErrorMessage(err));
    } finally {
      setPendingAction(null);
    }
  };

  const returnToEntry = async () => {
    setGlobalError(null);
    setInfoMessage(null);
    setTransferSuggested(null);
    form.resetAll();
    if (type === "sign-in") await signIn?.reset?.();
    else await signUp?.reset?.();
    setStep("entry");
  };

  const emailId = `${idPrefix}-email`;
  const emailErrId = `${idPrefix}-email-error`;
  const pwdId = `${idPrefix}-password`;
  const pwdErrId = `${idPrefix}-password-error`;
  const pwdRulesId = `${idPrefix}-password-rules`;
  const pwdWarnId = `${idPrefix}-password-warning`;
  const newPwdId = `${idPrefix}-new-password`;
  const newPwdErrId = `${idPrefix}-new-password-error`;
  const newPwdRulesId = `${idPrefix}-new-password-rules`;
  const nameId = `${idPrefix}-full-name`;
  const nameErrId = `${idPrefix}-full-name-error`;
  const userId = `${idPrefix}-username`;
  const userErrId = `${idPrefix}-username-error`;
  const codeId = `${idPrefix}-code`;
  const codeErrId = `${idPrefix}-code-error`;
  const entId = `${idPrefix}-enterprise-email`;
  const entErrId = `${idPrefix}-enterprise-error`;
  const legalId = `${idPrefix}-legal`;

  const passwordRules = buildPasswordRequirements();
  const passwordPattern = buildPasswordPattern();
  const hasSocialProviders = capabilities.socialProviders.length > 0;
  const showProviderSection =
    !clerk.loaded ||
    hasSocialProviders ||
    (type === "sign-in" && capabilities.passkeySignInEnabled) ||
    capabilities.enterpriseSsoEnabled;

  const altModeHref = buildAuthModeHref(
    type === "sign-in" ? "sign-up" : "sign-in",
    redirectUrl,
    isValidEmailValue(resolvedEmail) ? resolvedEmail.trim() : undefined,
  );

  const renderAlerts = () => (
    <>
      {effectiveGlobalError ? (
        <div
          ref={alertRef}
          className="sw-auth-alert"
          role="alert"
          tabIndex={-1}
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div className="grid gap-1.5">
            <span>{effectiveGlobalError}</span>
            {transferSuggested ? (
              <Link
                href={buildAuthModeHref(
                  transferSuggested,
                  redirectUrl,
                  isValidEmailValue(resolvedEmail)
                    ? resolvedEmail.trim()
                    : undefined,
                )}
                className="sw-link w-fit"
              >
                {transferSuggested === "sign-up"
                  ? "Create an account with this email →"
                  : "Sign in with this email →"}
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}

      {infoMessage ? (
        <div className="sw-auth-alert sw-auth-alert--info" role="status">
          <Mail size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{infoMessage}</span>
        </div>
      ) : null}
    </>
  );

  const renderVerificationCodeForm = (
    heading: string,
    subtitle: string,
    submitLabel: string,
    onSubmit: (e: React.FormEvent) => void,
    onResend?: () => void,
  ) => (
    <>
      <div className="sw-auth-header">
        <h1 className="sw-auth-h1">{heading}</h1>
        <p className="sw-auth-sub">{subtitle}</p>
      </div>

      {renderAlerts()}

      <form className="sw-auth-form" onSubmit={onSubmit} noValidate>
        <div className="sw-auth-field">
          <label htmlFor={codeId} className="sw-auth-label">
            Verification code
          </label>
          <input
            ref={codeRef}
            id={codeId}
            name="code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            spellCheck={false}
            autoCorrect="off"
            autoCapitalize="none"
            enterKeyHint="done"
            maxLength={10}
            required
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              form.clearFieldError("code");
            }}
            placeholder="000000"
            className="sw-auth-input sw-auth-input--otp"
            {...form.getFieldAria("code", undefined, codeErrId)}
          />
          {form.errors.code ? (
            <div id={codeErrId} className="sw-auth-field-error">
              <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{form.errors.code}</span>
            </div>
          ) : null}
        </div>

        <button type="submit" className="sw-auth-submit" disabled={isBusy}>
          {isBusy ? (
            <Loader2 size={18} className="animate-spin" aria-hidden="true" />
          ) : null}
          <span>{submitLabel}</span>
          {!isBusy ? <ArrowRight size={17} aria-hidden="true" /> : null}
        </button>

        <div className="sw-auth-row-actions">
          <button
            type="button"
            className="sw-auth-inline-action"
            onClick={() => void returnToEntry()}
            disabled={isBusy}
          >
            ← Use another method
          </button>
          {onResend ? (
            <button
              type="button"
              className="sw-auth-inline-action"
              onClick={onResend}
              disabled={isBusy || resendCooldown > 0}
            >
              {resendCooldown > 0
                ? `Resend in ${resendCooldown}s`
                : "Resend code"}
            </button>
          ) : null}
        </div>
      </form>
    </>
  );

  return (
    <AuthShell
      mode={type}
      redirectUrl={redirectUrl}
      prefillEmail={
        isValidEmailValue(resolvedEmail) ? resolvedEmail.trim() : undefined
      }
    >
      <div className="sw-sr-only" aria-live="polite">
        {form.liveAnnouncement}
      </div>

      <ClerkFailed>
        <div className="sw-auth-alert" role="alert">
          <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div className="grid gap-1.5">
            <span>
              Unable to reach Clerk authentication right now. Check your network connection or Clerk publishable key and reload.
            </span>
            <button
              type="button"
              className="sw-link w-fit"
              onClick={() => window.location.reload()}
            >
              Reload page
            </button>
          </div>
        </div>
      </ClerkFailed>

      {effectiveStep === "verify_email_code" ? (
        renderVerificationCodeForm(
          "Check your email",
          `Enter the verification code sent to ${resolvedEmail || "your inbox"}.`,
          type === "sign-in" ? "Verify and sign in" : "Verify and create account",
          handleVerifyEmailCode,
          handleResendEmailCode,
        )
      ) : effectiveStep === "second_factor" ? (
        renderVerificationCodeForm(
          "Verify your identity",
          effectiveSecondFactorKind === "totp"
            ? "Enter the 6-digit code from your authenticator app."
            : effectiveSecondFactorKind === "backup_code"
              ? "Enter one of your single-use backup codes."
              : effectiveSecondFactorKind === "phone_code"
                ? "Enter the SMS verification code sent to your phone."
                : "Enter the verification code sent to your email to trust this device.",
          "Confirm and sign in",
          handleSecondFactorSubmit,
          effectiveSecondFactorKind === "email_code"
            ? () => {
                void signIn?.mfa.sendEmailCode();
                setResendCooldown(RESEND_COOLDOWN_SECONDS);
              }
            : effectiveSecondFactorKind === "phone_code"
              ? () => {
                  void signIn?.mfa.sendPhoneCode();
                  setResendCooldown(RESEND_COOLDOWN_SECONDS);
                }
              : undefined,
        )
      ) : effectiveStep === "forgot_request" ? (
        <>
          <div className="sw-auth-header">
            <h1 className="sw-auth-h1">Reset your password</h1>
            <p className="sw-auth-sub">
              Enter your account email and we will send a one-time reset code.
            </p>
          </div>

          {renderAlerts()}

          <form className="sw-auth-form" onSubmit={handleForgotRequest} noValidate>
            <div className="sw-auth-field">
              <label htmlFor={emailId} className="sw-auth-label">
                Email address
              </label>
              <input
                ref={emailRef}
                id={emailId}
                name="email"
                type="email"
                autoComplete="username"
                spellCheck={false}
                autoCorrect="off"
                autoCapitalize="none"
                enterKeyHint="done"
                required
                value={resolvedEmail}
                onChange={(e) => {
                  setEmailDraft(e.target.value);
                  form.clearFieldError("email");
                }}
                onBlur={() => {
                  form.markTouched("email");
                  if (resolvedEmail.trim()) {
                    form.validateField(
                      "email",
                      emailRef.current,
                      "Email address",
                      (el) =>
                        !isValidEmailValue(el.value)
                          ? "Enter a valid email address."
                          : null,
                    );
                  }
                }}
                placeholder="you@company.com"
                className="sw-auth-input"
                {...form.getFieldAria("email", undefined, emailErrId)}
              />
              {form.errors.email ? (
                <div id={emailErrId} className="sw-auth-field-error">
                  <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{form.errors.email}</span>
                </div>
              ) : null}
            </div>

            <button type="submit" className="sw-auth-submit" disabled={isBusy}>
              {isBusy ? (
                <Loader2 size={18} className="animate-spin" aria-hidden="true" />
              ) : null}
              <span>Send reset code</span>
              {!isBusy ? <ArrowRight size={17} aria-hidden="true" /> : null}
            </button>

            <button
              type="button"
              className="sw-auth-inline-action w-fit"
              onClick={() => void returnToEntry()}
            >
              ← Back to sign in
            </button>
          </form>
        </>
      ) : effectiveStep === "forgot_verify" ? (
        renderVerificationCodeForm(
          "Enter reset code",
          `Enter the 6-digit password reset code sent to ${resolvedEmail}.`,
          "Verify reset code",
          handleForgotVerify,
          () => {
            void signIn?.resetPasswordEmailCode.sendCode();
            setResendCooldown(RESEND_COOLDOWN_SECONDS);
          },
        )
      ) : effectiveStep === "forgot_new_password" ? (
        <>
          <div className="sw-auth-header">
            <h1 className="sw-auth-h1">Choose a new password</h1>
            <p className="sw-auth-sub">
              Set a strong password to finish recovering your account.
            </p>
          </div>

          {renderAlerts()}

          <form
            className="sw-auth-form"
            onSubmit={handleForgotNewPassword}
            noValidate
          >
            <div className="sw-auth-field">
              <label htmlFor={newPwdId} className="sw-auth-label">
                New password
              </label>
              <ul id={newPwdRulesId} className="sw-auth-rules">
                {passwordRules.map((rule) => (
                  <li key={rule}>· {rule}</li>
                ))}
              </ul>
              <div className="sw-auth-input-wrap">
                <input
                  ref={newPasswordRef}
                  id={newPwdId}
                  name="new-password"
                  type={showNewPassword ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={capabilities.passwordMinLength}
                  pattern={passwordPattern}
                  enterKeyHint="done"
                  required
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    form.clearFieldError("newPassword");
                  }}
                  placeholder="Enter new password"
                  className="sw-auth-input sw-auth-input--with-toggle"
                  {...form.getFieldAria("newPassword", newPwdRulesId, newPwdErrId)}
                />
                <button
                  type="button"
                  className="sw-auth-eye-btn"
                  aria-pressed={showNewPassword}
                  aria-label={
                    showNewPassword ? "Hide password" : "Show password"
                  }
                  aria-describedby={pwdWarnId}
                  onClick={() => setShowNewPassword((s) => !s)}
                >
                  {showNewPassword ? (
                    <EyeOff size={18} aria-hidden="true" />
                  ) : (
                    <Eye size={18} aria-hidden="true" />
                  )}
                </button>
              </div>
              <span id={pwdWarnId} className="sw-sr-only">
                Warning: showing your password displays it on the screen.
              </span>
              {form.errors.newPassword ? (
                <div id={newPwdErrId} className="sw-auth-field-error">
                  <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{form.errors.newPassword}</span>
                </div>
              ) : null}
            </div>

            <button type="submit" className="sw-auth-submit" disabled={isBusy}>
              {isBusy ? (
                <Loader2 size={18} className="animate-spin" aria-hidden="true" />
              ) : null}
              <span>Update password and sign in</span>
              {!isBusy ? <ArrowRight size={17} aria-hidden="true" /> : null}
            </button>
          </form>
        </>
      ) : effectiveStep === "enterprise_sso" ? (
        <>
          <div className="sw-auth-header">
            <h1 className="sw-auth-h1">Enterprise SSO</h1>
            <p className="sw-auth-sub">
              Enter your work email address to continue with your organization&apos;s identity provider.
            </p>
          </div>

          {renderAlerts()}

          <form
            className="sw-auth-form"
            onSubmit={handleEnterpriseSsoSubmit}
            noValidate
          >
            <div className="sw-auth-field">
              <label htmlFor={entId} className="sw-auth-label">
                Work email
              </label>
              <input
                ref={enterpriseEmailRef}
                id={entId}
                name="enterprise-email"
                type="email"
                autoComplete="email"
                spellCheck={false}
                autoCorrect="off"
                autoCapitalize="none"
                enterKeyHint="done"
                required
                value={enterpriseEmail}
                onChange={(e) => {
                  setEnterpriseEmail(e.target.value);
                  form.clearFieldError("enterpriseEmail");
                }}
                placeholder="name@company.com"
                className="sw-auth-input"
                {...form.getFieldAria("enterpriseEmail", undefined, entErrId)}
              />
              {form.errors.enterpriseEmail ? (
                <div id={entErrId} className="sw-auth-field-error">
                  <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{form.errors.enterpriseEmail}</span>
                </div>
              ) : null}
            </div>

            <button type="submit" className="sw-auth-submit" disabled={isBusy}>
              {isBusy ? (
                <Loader2 size={18} className="animate-spin" aria-hidden="true" />
              ) : null}
              <span>Continue with SSO</span>
              {!isBusy ? <ArrowRight size={17} aria-hidden="true" /> : null}
            </button>

            <button
              type="button"
              className="sw-auth-inline-action w-fit"
              onClick={() => void returnToEntry()}
            >
              ← All {type === "sign-in" ? "sign-in" : "sign-up"} options
            </button>
          </form>
        </>
      ) : effectiveStep === "missing_requirements" ? (
        <>
          <div className="sw-auth-header">
            <h1 className="sw-auth-h1">Finish setting up</h1>
            <p className="sw-auth-sub">
              Provide the remaining details required to activate your StoneWeave account.
            </p>
          </div>

          {renderAlerts()}

          <form
            className="sw-auth-form"
            onSubmit={handleMissingRequirementsSubmit}
            noValidate
          >
            {(signUp?.missingFields?.includes("first_name") ||
              signUp?.missingFields?.includes("last_name")) && (
              <div className="sw-auth-field">
                <label htmlFor={nameId} className="sw-auth-label">
                  Full name
                </label>
                <input
                  ref={fullNameRef}
                  id={nameId}
                  name="name"
                  type="text"
                  autoComplete="name"
                  enterKeyHint="next"
                  required
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    form.clearFieldError("fullName");
                  }}
                  placeholder="Alex Rivera"
                  className="sw-auth-input"
                  {...form.getFieldAria("fullName", undefined, nameErrId)}
                />
                {form.errors.fullName ? (
                  <div id={nameErrId} className="sw-auth-field-error">
                    <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{form.errors.fullName}</span>
                  </div>
                ) : null}
              </div>
            )}

            {signUp?.missingFields?.includes("username") && (
              <div className="sw-auth-field">
                <label htmlFor={userId} className="sw-auth-label">
                  Username
                </label>
                <input
                  ref={usernameRef}
                  id={userId}
                  name="username"
                  type="text"
                  autoComplete="username"
                  spellCheck={false}
                  autoCorrect="off"
                  autoCapitalize="none"
                  enterKeyHint="done"
                  required
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    form.clearFieldError("username");
                  }}
                  placeholder="alexrivera"
                  className="sw-auth-input"
                  {...form.getFieldAria("username", undefined, userErrId)}
                />
                {form.errors.username ? (
                  <div id={userErrId} className="sw-auth-field-error">
                    <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{form.errors.username}</span>
                  </div>
                ) : null}
              </div>
            )}

            {signUp?.missingFields?.includes("legal_accepted") && (
              <label className="sw-auth-check-row" htmlFor={legalId}>
                <input
                  id={legalId}
                  type="checkbox"
                  className="sw-auth-checkbox"
                  checked={legalAccepted}
                  onChange={(e) => setLegalAccepted(e.target.checked)}
                />
                <span>
                  I agree to the StoneWeave Terms of Service and Privacy Policy.
                </span>
              </label>
            )}

            <button type="submit" className="sw-auth-submit" disabled={isBusy}>
              {isBusy ? (
                <Loader2 size={18} className="animate-spin" aria-hidden="true" />
              ) : null}
              <span>Complete registration</span>
              {!isBusy ? <ArrowRight size={17} aria-hidden="true" /> : null}
            </button>
          </form>
        </>
      ) : (
        <>
          <div className="sw-auth-header">
            <h1 className="sw-auth-h1">
              {type === "sign-in"
                ? "Sign in to StoneWeave"
                : "Create your account"}
            </h1>
            <p className="sw-auth-sub">
              {type === "sign-in"
                ? "Continue with email or one of your connected Clerk providers."
                : "Start building with email or a connected Clerk provider."}
            </p>
          </div>

          {renderAlerts()}

          {showProviderSection ? (
            <section
              className="sw-auth-providers"
              aria-label="Third-party providers"
            >
              {!clerk.loaded ? (
                <div className="sw-auth-providers-grid" data-count="2">
                  <div className="sw-auth-provider-skeleton" aria-hidden="true" />
                  <div className="sw-auth-provider-skeleton" aria-hidden="true" />
                </div>
              ) : (
                <>
                  {hasSocialProviders ? (
                    <div
                      className="sw-auth-providers-grid"
                      data-count={capabilities.socialProviders.length}
                    >
                      {capabilities.socialProviders.map((provider) => (
                        <button
                          key={provider.strategy}
                          type="button"
                          className="sw-auth-provider-btn"
                          disabled={isBusy}
                          onClick={() =>
                            void handleOAuthClick(provider.strategy)
                          }
                        >
                          {pendingAction === provider.strategy ? (
                            <Loader2
                              size={18}
                              className="animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <ProviderIcon
                              strategy={provider.strategy}
                              name={provider.name}
                              logoUrl={provider.logoUrl}
                            />
                          )}
                          <span>{provider.name}</span>
                        </button>
                      ))}
                    </div>
                  ) : null}

                  {type === "sign-in" && capabilities.passkeySignInEnabled ? (
                    <button
                      type="button"
                      className="sw-auth-provider-btn"
                      disabled={isBusy}
                      onClick={() => void handlePasskeySignIn()}
                    >
                      {pendingAction === "passkey" ? (
                        <Loader2
                          size={18}
                          className="animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <KeyRound size={17} aria-hidden="true" />
                      )}
                      <span>Continue with passkey</span>
                    </button>
                  ) : null}

                  {capabilities.enterpriseSsoEnabled ? (
                    <button
                      type="button"
                      className="sw-auth-provider-btn"
                      disabled={isBusy}
                      onClick={() => {
                        setGlobalError(null);
                        setStep("enterprise_sso");
                      }}
                    >
                      <Building2 size={17} aria-hidden="true" />
                      <span>Continue with Enterprise SSO</span>
                    </button>
                  ) : null}
                </>
              )}

              {capabilities.emailEnabled ? (
                <div className="sw-auth-divider" aria-hidden="true">
                  <span>or continue with email</span>
                </div>
              ) : null}
            </section>
          ) : null}

          {capabilities.emailEnabled ? (
            <form
              className="sw-auth-form"
              onSubmit={
                type === "sign-in" ? handleSignInSubmit : handleSignUpSubmit
              }
              noValidate
            >
              {capabilities.passwordEnabled && capabilities.emailCodeEnabled && (type === "sign-in" || !capabilities.passwordRequired) ? (
                <div
                  className="sw-auth-method-tabs"
                  role="group"
                  aria-label="Email authentication method"
                >
                  <button
                    type="button"
                    className="sw-auth-method-tab"
                    aria-pressed={effectiveEmailMethod === "password"}
                    onClick={() => {
                      setEmailMethod("password");
                      setGlobalError(null);
                      form.clearFieldError("password");
                    }}
                  >
                    Password
                  </button>
                  <button
                    type="button"
                    className="sw-auth-method-tab"
                    aria-pressed={effectiveEmailMethod === "email_code"}
                    onClick={() => {
                      setEmailMethod("email_code");
                      setGlobalError(null);
                      form.clearFieldError("password");
                    }}
                  >
                    Email code
                  </button>
                </div>
              ) : null}

              {type === "sign-up" &&
              (capabilities.firstNameEnabled || capabilities.lastNameEnabled) ? (
                <div className="sw-auth-field">
                  <label htmlFor={nameId} className="sw-auth-label">
                    Full name
                    {!capabilities.firstNameRequired &&
                    !capabilities.lastNameRequired
                      ? " (optional)"
                      : ""}
                  </label>
                  <input
                    ref={fullNameRef}
                    id={nameId}
                    name="name"
                    type="text"
                    autoComplete="name"
                    enterKeyHint="next"
                    required={
                      capabilities.firstNameRequired ||
                      capabilities.lastNameRequired
                    }
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      form.clearFieldError("fullName");
                    }}
                    onBlur={() => {
                      if (
                        capabilities.firstNameRequired ||
                        capabilities.lastNameRequired
                      ) {
                        form.validateField(
                          "fullName",
                          fullNameRef.current,
                          "Full name",
                        );
                      }
                    }}
                    placeholder="Alex Rivera"
                    className="sw-auth-input"
                    {...form.getFieldAria("fullName", undefined, nameErrId)}
                  />
                  {form.errors.fullName ? (
                    <div id={nameErrId} className="sw-auth-field-error">
                      <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                      <span>{form.errors.fullName}</span>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {type === "sign-up" && capabilities.usernameEnabled ? (
                <div className="sw-auth-field">
                  <label htmlFor={userId} className="sw-auth-label">
                    Username{!capabilities.usernameRequired ? " (optional)" : ""}
                  </label>
                  <input
                    ref={usernameRef}
                    id={userId}
                    name="username"
                    type="text"
                    autoComplete="username"
                    spellCheck={false}
                    autoCorrect="off"
                    autoCapitalize="none"
                    enterKeyHint="next"
                    required={capabilities.usernameRequired}
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      form.clearFieldError("username");
                    }}
                    placeholder="alexrivera"
                    className="sw-auth-input"
                    {...form.getFieldAria("username", undefined, userErrId)}
                  />
                  {form.errors.username ? (
                    <div id={userErrId} className="sw-auth-field-error">
                      <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                      <span>{form.errors.username}</span>
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div className="sw-auth-field">
                <label htmlFor={emailId} className="sw-auth-label">
                  Email address
                </label>
                <input
                  ref={emailRef}
                  id={emailId}
                  name="email"
                  type="email"
                  autoComplete="username"
                  spellCheck={false}
                  autoCorrect="off"
                  autoCapitalize="none"
                  enterKeyHint={effectiveEmailMethod === "password" ? "next" : "done"}
                  required
                  value={resolvedEmail}
                  onChange={(e) => {
                    setEmailDraft(e.target.value);
                    if (isValidEmailValue(e.target.value)) {
                      form.clearFieldError("email");
                    }
                  }}
                  onBlur={() => {
                    form.markTouched("email");
                    if (resolvedEmail.trim().length > 0) {
                      form.validateField(
                        "email",
                        emailRef.current,
                        "Email address",
                        (el) =>
                          !isValidEmailValue(el.value)
                            ? "Enter a valid email address."
                            : null,
                      );
                    }
                  }}
                  placeholder="you@company.com"
                  className="sw-auth-input"
                  {...form.getFieldAria("email", undefined, emailErrId)}
                />
                {form.errors.email ? (
                  <div id={emailErrId} className="sw-auth-field-error">
                    <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{form.errors.email}</span>
                  </div>
                ) : null}
              </div>

              {effectiveEmailMethod === "password" && capabilities.passwordEnabled ? (
                <div className="sw-auth-field">
                  <div className="sw-auth-label-row">
                    <label htmlFor={pwdId} className="sw-auth-label">
                      Password
                    </label>
                    {type === "sign-in" ? (
                      <button
                        type="button"
                        className="sw-auth-inline-action"
                        onClick={() => {
                          setGlobalError(null);
                          setInfoMessage(null);
                          form.resetAll();
                          setStep("forgot_request");
                        }}
                      >
                        Forgot password?
                      </button>
                    ) : null}
                  </div>

                  {type === "sign-up" ? (
                    <ul id={pwdRulesId} className="sw-auth-rules">
                      {passwordRules.map((rule) => (
                        <li key={rule}>· {rule}</li>
                      ))}
                    </ul>
                  ) : null}

                  <div className="sw-auth-input-wrap">
                    <input
                      ref={passwordRef}
                      id={pwdId}
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={
                        type === "sign-in"
                          ? "current-password"
                          : "new-password"
                      }
                      minLength={
                        type === "sign-up"
                          ? capabilities.passwordMinLength
                          : undefined
                      }
                      pattern={type === "sign-up" ? passwordPattern : undefined}
                      enterKeyHint="done"
                      required
                      value={password}
                      onChange={(e) => {
                        const nextVal = e.target.value;
                        setPassword(nextVal);
                        if (type === "sign-in") {
                          if (nextVal.length > 0) form.clearFieldError("password");
                        } else if (
                          nextVal.length >= capabilities.passwordMinLength
                        ) {
                          form.clearFieldError("password");
                        }
                      }}
                      onBlur={() => {
                        form.markTouched("password");
                        if (password.length > 0 && type === "sign-up") {
                          form.validateField(
                            "password",
                            passwordRef.current,
                            "Password",
                            (el) => {
                              if (el.value.length < capabilities.passwordMinLength) {
                                return `Password must be at least ${capabilities.passwordMinLength} characters.`;
                              }
                              if (!el.validity.valid) {
                                return "Password must satisfy all listed requirements.";
                              }
                              return null;
                            },
                          );
                        }
                      }}
                      placeholder={
                        type === "sign-in"
                          ? "Enter your password"
                          : "Create a strong password"
                      }
                      className="sw-auth-input sw-auth-input--with-toggle"
                      {...form.getFieldAria(
                        "password",
                        type === "sign-up" ? pwdRulesId : undefined,
                        pwdErrId,
                      )}
                    />
                    <button
                      type="button"
                      className="sw-auth-eye-btn"
                      aria-pressed={showPassword}
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      aria-describedby={pwdWarnId}
                      onClick={() => setShowPassword((s) => !s)}
                    >
                      {showPassword ? (
                        <EyeOff size={18} aria-hidden="true" />
                      ) : (
                        <Eye size={18} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  <span id={pwdWarnId} className="sw-sr-only">
                    Warning: showing your password displays it on the screen.
                  </span>

                  {form.errors.password ? (
                    <div id={pwdErrId} className="sw-auth-field-error">
                      <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                      <span>{form.errors.password}</span>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {type === "sign-up" && capabilities.legalConsentEnabled ? (
                <label className="sw-auth-check-row" htmlFor={legalId}>
                  <input
                    id={legalId}
                    type="checkbox"
                    className="sw-auth-checkbox"
                    checked={legalAccepted}
                    onChange={(e) => setLegalAccepted(e.target.checked)}
                  />
                  <span>
                    I agree to the StoneWeave Terms of Service and Privacy Policy.
                  </span>
                </label>
              ) : null}

              {type === "sign-up" ? (
                <div id="clerk-captcha" data-cl-theme="dark" />
              ) : null}

              <button type="submit" className="sw-auth-submit" disabled={isBusy}>
                {isBusy ? (
                  <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                ) : null}
                <span>
                  {type === "sign-in"
                    ? effectiveEmailMethod === "email_code"
                      ? "Send sign-in code"
                      : "Sign in to studio"
                    : effectiveEmailMethod === "email_code"
                      ? "Send verification code"
                      : "Create account"}
                </span>
                {!isBusy ? <ArrowRight size={17} aria-hidden="true" /> : null}
              </button>
            </form>
          ) : null}

          <div className="sw-auth-row-actions">
            <span className="text-sm text-[var(--sw-mute)]">
              {type === "sign-in"
                ? "New to StoneWeave?"
                : "Already have an account?"}
            </span>
            <Link href={altModeHref} className="sw-link">
              {type === "sign-in" ? "Create an account" : "Sign in instead"}
            </Link>
          </div>
        </>
      )}
    </AuthShell>
  );
}
