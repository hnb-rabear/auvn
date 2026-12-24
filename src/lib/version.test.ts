import { afterEach, describe, expect, it, vi } from "vitest";

describe("formatBuildInfo", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each(["UTC", "Asia/Ho_Chi_Minh"])("luôn in giờ VN dù máy ở múi giờ %s", async (tz) => {
    vi.stubEnv("TZ", tz);
    vi.stubEnv("NEXT_PUBLIC_BUILD_SHA", "abc1234");
    vi.stubEnv("NEXT_PUBLIC_BUILD_TIME", "2026-12-24T18:58:00Z");
    vi.resetModules();
    const { formatBuildInfo } = await import("./version");
    expect(formatBuildInfo()).toBe("build abc1234 · 01:58 25/12");
  });
});
