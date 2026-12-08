import type { Metadata } from "next";

import { buildSeoMetadata } from "@/lib/seo";

import FeaturesPageClient from "./FeaturesPageClient";

export const metadata: Metadata = buildSeoMetadata({
  title: "Features",
  description:
    "Explore NextStop.ai meeting capture, AI summaries, decisions, tasks, canonical artifacts, and Notion or Google workspace follow-up.",
  path: "/features",
});

export default function FeaturesPage() {
  return <FeaturesPageClient />;
}
