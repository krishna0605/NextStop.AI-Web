import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase-server";
import { buildSeoMetadata } from "@/lib/seo";

import { MarketingHome } from "./MarketingHome";

export const metadata: Metadata = buildSeoMetadata({
  title: "AI Meeting Notes, Tasks, and Workspace Follow-up",
  description:
    "NextStop.ai captures meeting context and turns it into reviewed summaries, action items, decisions, drafts, and Notion or Google follow-up.",
  path: "/",
});

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/app-entry");
  }

  return <MarketingHome />;
}
