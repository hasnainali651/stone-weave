import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Welcome",
  description: "Thanks for choosing StoneWeave.",
  robots: { index: false, follow: false },
};

export default function WelcomePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-16">
      <section className="w-full max-w-xl rounded-2xl border border-border bg-card p-8 text-center sm:p-12">
        <p className="text-sm font-medium text-muted-foreground">StoneWeave</p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight">
          Thanks for choosing StoneWeave.
        </h1>
        <p className="mt-4 text-muted-foreground">
          Your checkout is complete. Your plan may take a moment to appear in your workspace.
        </p>
        <Button asChild size="lg" className="mt-8 h-12">
          <Link href="/dashboard">Open your workspace</Link>
        </Button>
      </section>
    </main>
  );
}
