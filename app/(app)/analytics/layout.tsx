import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Analytics",
  description: "View project metrics, generation stats, and AI credit usage on StoneWeave.",
  robots: { index: false, follow: false },
};

export default function AnalyticsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
