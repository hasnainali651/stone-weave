import type { Metadata, Viewport } from "next";
import { Geist, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { ClerkProvider } from "@clerk/nextjs";
import { dark } from "@clerk/themes";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = JetBrains_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  themeColor: "#09090b",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL("https://stoneweave.com"),
  title: {
    default: "StoneWeave | Prompt to App in Seconds",
    template: "%s | StoneWeave",
  },
  description:
    "The AI-powered full-stack coding platform that turns your ideas into production-ready web applications. Features real-time AI code generation, live web preview, Monaco editor, and version control.",
  keywords: [
    "StoneWeave",
    "AI coding platform",
    "prompt to app",
    "AI web app generator",
    "full-stack AI builder",
    "Monaco code editor",
    "React app generator",
    "production-ready SaaS",
    "Cloudflare worker AI",
  ],
  authors: [{ name: "StoneWeave Team", url: "https://stoneweave.com" }],
  creator: "StoneWeave",
  publisher: "StoneWeave",
  category: "Technology & Software",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: "/logo-no-bg.svg",
    shortcut: "/logo-no-bg.svg",
    apple: "/logo-no-bg.svg",
  },
  openGraph: {
    title: "StoneWeave | Prompt to App in Seconds",
    description:
      "Turn your natural language prompts into production-ready full-stack web applications with live preview and code editing.",
    url: "https://stoneweave.com",
    siteName: "StoneWeave",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "StoneWeave AI Web App Generator",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "StoneWeave | Prompt to App in Seconds",
    description:
      "Turn natural language into production-ready full-stack web apps in seconds.",
    images: ["/og-image.jpg"],
    creator: "@stoneweave",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider
      afterSignOutUrl="/"
      appearance={{
        theme: dark,
      }}
    >
      <html
        lang="en"
        className="dark scroll-smooth"
        data-scroll-behavior="smooth"
        suppressHydrationWarning
      >
        <body
          className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground selection:bg-primary selection:text-on-primary`}
          suppressHydrationWarning
        >
          <Providers>
            <div>{children}</div>
          </Providers>
          <Analytics />
          <SpeedInsights />
        </body>
      </html>
    </ClerkProvider>
  );
}
