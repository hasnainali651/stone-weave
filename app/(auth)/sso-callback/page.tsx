import type { Metadata } from "next";
import { SsoCallbackView } from "@/components/auth/sso-callback-view";

export const metadata: Metadata = {
  title: "Completing Sign In",
  description: "Completing authentication with StoneWeave.",
  robots: { index: false, follow: false },
};

export default function SsoCallbackPage() {
  return <SsoCallbackView />;
}
