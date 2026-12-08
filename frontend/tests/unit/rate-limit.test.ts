import { enforceRateLimit } from "@/lib/rate-limit";

describe("rate limit degradation policy", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("fails closed in production when Redis is not configured", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("REDIS_URL", "");

    await expect(
      enforceRateLimit({
        policyName: "meeting_process",
        userId: "user_123",
        meetingId: "meeting_123",
      })
    ).resolves.toEqual({
      allowed: false,
      retryAfterSeconds: 60,
      policyName: "meeting_process",
    });
  });

  it("stays open for local development when Redis is not configured", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("REDIS_URL", "");

    await expect(
      enforceRateLimit({
        policyName: "meeting_process",
        userId: "user_123",
        meetingId: "meeting_123",
      })
    ).resolves.toEqual({
      allowed: true,
      retryAfterSeconds: null,
      policyName: "meeting_process",
    });
  });
});
