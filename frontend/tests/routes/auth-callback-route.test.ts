import { GET } from "@/app/auth/callback/route";
import { createClient } from "@/lib/supabase-server";

vi.mock("@/lib/supabase-admin", () => ({
  createAdminClient: vi.fn(),
}));

vi.mock("@/lib/supabase-server", () => ({
  createClient: vi.fn(),
}));

describe("GET /auth/callback", () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
  });

  it("redirects provider failures back to the Notion dashboard with provider details", async () => {
    const request = new Request(
      "https://nextstop.ai/auth/callback?error=server_error&error_code=unexpected_failure&error_description=Unable+to+exchange+external+code&intent=connect-notion&next=%2Fdashboard%2Fnotion"
    );

    const response = await GET(request);
    const location = response.headers.get("location");

    expect(response.status).toBe(307);
    expect(location).toContain("/dashboard/notion");
    expect(location).toContain("oauth_error=server_error");
    expect(location).toContain("oauth_error_code=unexpected_failure");
  });

  it("ignores forwarded host when completing auth redirects", async () => {
    // Redirects go to the configured app origin, so pin it instead of
    // inheriting whatever APP_URL the CI job or shell happens to set.
    vi.stubEnv("APP_URL", "https://nextstop.ai");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.stubEnv("PRODUCTION_BASE_URL", "");
    vi.mocked(createClient).mockResolvedValueOnce({
      auth: {
        exchangeCodeForSession: vi.fn(async () => ({
          data: {
            user: { id: "user_123", email: "user@example.com" },
            session: {},
          },
          error: null,
        })),
      },
    } as never);

    const request = new Request(
      "https://nextstop.ai/auth/callback?code=oauth-code&next=%2Fdashboard",
      {
        headers: {
          "x-forwarded-host": "attacker.example",
        },
      }
    );

    const response = await GET(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://nextstop.ai/dashboard");
  });
});
