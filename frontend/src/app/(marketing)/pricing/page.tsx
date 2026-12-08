import type { Metadata } from "next";

import { buildSeoMetadata } from "@/lib/seo";

import PricingPageClient from "./PricingPageClient";

export const metadata: Metadata = buildSeoMetadata({
  title: "Pricing",
  description:
    "Choose a NextStop.ai plan for AI meeting notes, structured tasks, decisions, exports, and workspace follow-up.",
  path: "/pricing",
});

export default function PricingPage() {
  return <PricingPageClient />;
}
