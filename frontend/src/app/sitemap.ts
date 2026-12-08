import type { MetadataRoute } from "next";

import { getCanonicalUrl, publicSitemapRoutes } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const weeklyRoutes = new Set(["/", "/features", "/pricing"]);

  return publicSitemapRoutes.map((route) => ({
    url: getCanonicalUrl(route),
    lastModified: now,
    changeFrequency: weeklyRoutes.has(route) ? "weekly" : "monthly",
    priority: route === "/" ? 1 : route === "/pricing" ? 0.9 : 0.7,
  }));
}
