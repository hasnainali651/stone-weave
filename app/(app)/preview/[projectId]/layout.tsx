import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Project Live Preview",
  description: "Full-screen live preview of your web application created with StoneWeave.",
  robots: { index: false, follow: false },
};

export default function PreviewLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
