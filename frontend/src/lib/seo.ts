import type { Metadata } from "next";

export const siteName = "NextStop.ai";

export const defaultSeoDescription =
  "NextStop.ai turns meetings into structured summaries, decisions, tasks, and workspace-ready artifacts for Notion and Google workflows.";

const defaultOrigin = "https://nextstop.ai";
const publicOgImage = "/brand/icon-256.png";

function readEnv(name: string) {
  const value = process.env[name]?.trim();
  return value && value.length > 0 ? value : null;
}

export function getCanonicalOrigin() {
  const configured = readEnv("APP_URL") || readEnv("NEXT_PUBLIC_APP_URL") || defaultOrigin;

  try {
    const url = new URL(configured);
    return url.origin;
  } catch {
    return defaultOrigin;
  }
}

export function getCanonicalUrl(path = "/") {
  return new URL(path, getCanonicalOrigin()).toString();
}

export function buildSeoMetadata({
  title,
  description = defaultSeoDescription,
  path = "/",
  noIndex = false,
}: {
  title: string;
  description?: string;
  path?: string;
  noIndex?: boolean;
}): Metadata {
  const canonicalUrl = getCanonicalUrl(path);

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    robots: {
      index: !noIndex,
      follow: !noIndex,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName,
      type: "website",
      images: [
        {
          url: publicOgImage,
          width: 256,
          height: 256,
          alt: `${siteName} product mark`,
        },
      ],
    },
    twitter: {
      card: "summary",
      title,
      description,
      images: [publicOgImage],
    },
  };
}

export function buildRootMetadata(): Metadata {
  return {
    ...buildSeoMetadata({
      title: `${siteName} | AI Meeting Notes, Tasks, and Workspace Follow-up`,
      description: defaultSeoDescription,
      path: "/",
    }),
    metadataBase: new URL(getCanonicalOrigin()),
    title: {
      default: `${siteName} | AI Meeting Notes, Tasks, and Workspace Follow-up`,
      template: `%s | ${siteName}`,
    },
    applicationName: siteName,
    category: "productivity",
    icons: {
      icon: [
        { url: "/brand/icon-32.png", sizes: "32x32", type: "image/png" },
        { url: "/brand/icon-256.png", sizes: "256x256", type: "image/png" },
      ],
      apple: [
        {
          url: "/brand/apple-touch-icon.png",
          sizes: "150x150",
          type: "image/png",
        },
      ],
      shortcut: "/brand/icon-32.png",
    },
  };
}

export function buildPublicJsonLd() {
  const origin = getCanonicalOrigin();

  return [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: siteName,
      url: origin,
      logo: getCanonicalUrl("/brand/icon-256.png"),
    },
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: siteName,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      url: origin,
      description: defaultSeoDescription,
      offers: {
        "@type": "Offer",
        category: "Subscription",
        url: getCanonicalUrl("/pricing"),
      },
    },
  ];
}

export const publicSitemapRoutes = [
  "/",
  "/about",
  "/features",
  "/how-it-works",
  "/pricing",
  "/security",
  "/privacy",
  "/terms",
  "/cookies",
] as const;
