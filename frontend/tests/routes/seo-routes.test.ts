import robots from "@/app/robots";
import sitemap from "@/app/sitemap";

describe("SEO route metadata", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns robots rules with private surfaces disallowed and sitemap linked", () => {
    vi.stubEnv("APP_URL", "https://nextstop.ai");

    expect(robots()).toEqual({
      rules: {
        userAgent: "*",
        allow: "/",
        disallow: ["/dashboard", "/app-entry", "/api", "/auth", "/smoke"],
      },
      sitemap: "https://nextstop.ai/sitemap.xml",
    });
  });

  it("returns only public canonical sitemap entries", () => {
    vi.stubEnv("APP_URL", "https://nextstop.ai");

    const urls = sitemap().map((entry) => entry.url);

    expect(urls).toEqual([
      "https://nextstop.ai/",
      "https://nextstop.ai/about",
      "https://nextstop.ai/features",
      "https://nextstop.ai/how-it-works",
      "https://nextstop.ai/pricing",
      "https://nextstop.ai/security",
      "https://nextstop.ai/privacy",
      "https://nextstop.ai/terms",
      "https://nextstop.ai/cookies",
    ]);
    expect(urls).not.toContain("https://nextstop.ai/login");
    expect(urls).not.toContain("https://nextstop.ai/dashboard");
    expect(urls).not.toContain("https://nextstop.ai/smoke");
    expect(sitemap()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          url: "https://nextstop.ai/pricing",
          changeFrequency: "weekly",
        }),
        expect.objectContaining({
          url: "https://nextstop.ai/privacy",
          changeFrequency: "monthly",
        }),
      ])
    );
  });
});
