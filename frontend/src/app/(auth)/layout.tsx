import type { Metadata } from "next";

import { AmbientBackground } from "@/components/AmbientBackground";
import { buildSeoMetadata } from "@/lib/seo";

import "../globals.css";

export const metadata: Metadata = buildSeoMetadata({
  title: "Account Access",
  description: "Sign in to your NextStop.ai account.",
  path: "/login",
  noIndex: true,
});

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <AmbientBackground />
      <div className="flex min-h-screen items-center justify-center px-4 py-12">
        {children}
      </div>
    </>
  );
}
