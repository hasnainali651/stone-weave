import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Project Editor",
  description: "AI-powered web application editor and interactive code preview studio.",
  robots: { index: false, follow: false },
};

export default function ProjectLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
