import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Account Settings & Subscription",
  description: "Manage your StoneWeave account profile, subscription plan, billing options, and AI credits.",
  robots: { index: false, follow: false },
};

export default function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
