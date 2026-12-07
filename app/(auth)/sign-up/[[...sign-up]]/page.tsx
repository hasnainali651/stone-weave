import type { Metadata } from "next";
import React from 'react'
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { SafeAuthPage } from "@/components/safe-auth-page";
import { sanitizeAndValidateRedirectUrl } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Sign Up",
  description: "Create a StoneWeave account and start building full-stack web applications with AI in seconds.",
  robots: { index: false, follow: false },
};

interface SignUpPageProps {
  searchParams?: Promise<{ redirect_url?: string }>;
}

const SignUpPage = async ({ searchParams }: SignUpPageProps) => {
  const { userId } = await auth();
  const params = searchParams ? await searchParams : undefined;
  const rawRedirectUrl = params?.redirect_url;
  const headersList = await headers();
  const host = headersList.get("host");
  const protocol = headersList.get("x-forwarded-proto") ?? "http";
  const serverOrigin = host ? `${protocol}://${host}` : undefined;
  const redirectUrl = sanitizeAndValidateRedirectUrl(rawRedirectUrl, serverOrigin);

  if (userId) {
    if (redirectUrl) {
      console.log(`[sign-up page] Authenticated user detected, redirecting to: ${redirectUrl}`);
      return redirect(redirectUrl);
    }
    console.log(`[sign-up page] Authenticated user detected, redirecting to /dashboard`);
    return redirect("/dashboard");
  }

  if (rawRedirectUrl) {
    console.log(`[sign-up page] Received redirect_url param: ${rawRedirectUrl}`);
  }

  return (
    <SafeAuthPage type="sign-up" rawRedirectUrl={rawRedirectUrl} />
  );
};

export default SignUpPage;
