import type { Metadata } from "next";

import { buildSeoMetadata } from "@/lib/seo";

import HowItWorksPageClient from "./HowItWorksPageClient";

export const metadata: Metadata = buildSeoMetadata({
  title: "How It Works",
  description:
    "See how NextStop.ai turns a meeting into reviewed summaries, action items, decisions, drafts, and workspace-ready follow-up.",
  path: "/how-it-works",
});

export default function HowItWorksPage() {
  return <HowItWorksPageClient />;
}
