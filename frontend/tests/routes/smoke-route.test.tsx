import SmokePage from "@/app/(marketing)/smoke/page";

describe("/smoke visibility", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is hidden in production when smoke routes are not explicitly enabled", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ENABLE_SMOKE_ROUTES", "");

    expect(() => SmokePage()).toThrow();
  });

  it("renders when smoke routes are explicitly enabled", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ENABLE_SMOKE_ROUTES", "true");

    expect(() => SmokePage()).not.toThrow();
  });
});
