import type { Metadata } from "next";
import { Navbar } from "@/components/landing/navbar";
import { Hero } from "@/components/landing/hero";
import { Features } from "@/components/landing/features";
import { ProductFlow } from "@/components/landing/product-flow";
import { Comparison } from "@/components/landing/comparison";
import { CTA } from "@/components/landing/cta";
import { Footer } from "@/components/landing/footer";

export const metadata: Metadata = {
  title: "StoneWeave | Prompt to App in Seconds - AI Web Application Builder",
  description:
    "Transform natural language prompts into production-ready full-stack web applications in seconds. Features real-time AI code generation, interactive web preview, Monaco editor, and version control.",
  alternates: {
    canonical: "https://stoneweave.vercel.app",
  },
  verification: {
    google: "B-BGMRS1aR9uhIFz2jcwcwIJOb2qaeHz_sM8Y22d-6o",
  },
  openGraph: {
    title: "StoneWeave | Prompt to App in Seconds",
    description:
      "Transform natural language prompts into production-ready full-stack web applications in seconds.",
    url: "https://stoneweave.vercel.app",
    siteName: "StoneWeave",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "StoneWeave Platform",
      },
    ],
    type: "website",
  },
};

export default function Home() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col selection:bg-foreground selection:text-background">
      <Navbar />
      <main className="flex-1">
        <Hero />
        <Features />
        <ProductFlow />
        <Comparison />
        <CTA />
      </main>
      <Footer />
    </div>
  );
}
