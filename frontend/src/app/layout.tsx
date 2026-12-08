import type { Metadata, Viewport } from "next";

import "./globals.css";
import { Providers } from "./providers";
import { buildRootMetadata } from "@/lib/seo";

export const metadata: Metadata = buildRootMetadata();

export const viewport: Viewport = {
  themeColor: "#050505",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased min-h-screen bg-black text-white w-full max-w-full">
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
