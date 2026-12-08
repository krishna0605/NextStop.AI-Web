import { buildSeoMetadata, getCanonicalOrigin, getCanonicalUrl } from "@/lib/seo";

describe("SEO helpers", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("prefers APP_URL for canonical URLs", () => {
    vi.stubEnv("APP_URL", "https://app.nextstop.ai/some-path");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://public.example.com");

    expect(getCanonicalOrigin()).toBe("https://app.nextstop.ai");
    expect(getCanonicalUrl("/pricing")).toBe("https://app.nextstop.ai/pricing");
  });

  it("falls back to NEXT_PUBLIC_APP_URL when APP_URL is missing", () => {
    vi.stubEnv("APP_URL", "");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://nextstop.ai");

    expect(getCanonicalUrl("/features")).toBe("https://nextstop.ai/features");
  });

  it("builds public metadata with canonical, Open Graph, and Twitter fields", () => {
    vi.stubEnv("APP_URL", "https://nextstop.ai");

    const metadata = buildSeoMetadata({
      title: "Features",
      description: "Feature description.",
      path: "/features",
    });

    expect(metadata.alternates).toEqual({
      canonical: "https://nextstop.ai/features",
    });
    expect(metadata.openGraph).toMatchObject({
      title: "Features",
      description: "Feature description.",
      url: "https://nextstop.ai/features",
    });
    expect(metadata.twitter).toMatchObject({
      card: "summary",
      title: "Features",
    });
    expect(metadata.robots).toMatchObject({
      index: true,
      follow: true,
    });
  });

  it("builds noindex metadata for private surfaces", () => {
    const metadata = buildSeoMetadata({
      title: "Dashboard",
      path: "/dashboard",
      noIndex: true,
    });

    expect(metadata.robots).toMatchObject({
      index: false,
      follow: false,
    });
  });
});
