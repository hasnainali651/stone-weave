import type { Metadata } from "next";
import React from 'react'
import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { SafeAuthPage } from "@/components/safe-auth-page";
import { sanitizeAndValidateRedirectUrl } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to your StoneWeave account to build full-stack AI web applications.",
  robots: { index: false, follow: false },
};

interface SignInPageProps {
  searchParams?: Promise<{ redirect_url?: string }>;
}

const SignInPage = async ({ searchParams }: SignInPageProps) => {
  const [{ userId }, user, params] = await Promise.all([
    auth(),
    (async () => {
      try {
        return await currentUser();
      } catch {
        return null;
      }
    })(),
    searchParams ?? Promise.resolve(undefined),
  ]);
  const rawRedirectUrl = params?.redirect_url;
  const headersList = await headers();
  const host = headersList.get("host");
  const protocol = headersList.get("x-forwarded-proto") ?? "http";
  const serverOrigin = host ? `${protocol}://${host}` : undefined;
  const redirectUrl = sanitizeAndValidateRedirectUrl(rawRedirectUrl, serverOrigin);

  const isAuthed = Boolean(userId) || Boolean(user?.id);

  if (isAuthed) {
    if (redirectUrl) {
      console.log(
        `[sign-in page] Server guard: user already authenticated (userId=${
          userId ?? user?.id
        }) via auth=${Boolean(userId)} currentUser=${Boolean(
          user?.id,
        )}. Redirecting to ${redirectUrl}`,
      );
      redirect(redirectUrl);
    }
    console.log(
      `[sign-in page] Server guard: user already authenticated (userId=${
        userId ?? user?.id
      }). Redirecting to /dashboard`,
    );
    redirect("/dashboard");
  }

  if (rawRedirectUrl) {
    console.log(`[sign-in page] Received redirect_url param: ${rawRedirectUrl}`);
  }

  return (
    <SafeAuthPage type="sign-in" rawRedirectUrl={rawRedirectUrl} />
  );
};

export default SignInPage;
