import type { Metadata } from "next";
import { LandingPage } from "@/components/stoneweave";

export const metadata: Metadata = {
  title: "StoneWeave | Prompt to App in Seconds",
  description:
    "Turn one plain sentence into a full-stack app you can run, inspect and keep. Describe it, generate it, preview it, rewind it, own it.",
};

export default function Page() {
  return <LandingPage />;
}
