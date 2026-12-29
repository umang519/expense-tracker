import { describe, expect, it } from "vitest";
import { detectInstallPlatform } from "./installPlatform";

describe("detectInstallPlatform", () => {
  it.each([
    ["ios", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1"],
    ["android", "Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36"],
    ["other", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36"],
    ["other", ""],
  ])("%s", (platform, userAgent) => {
    expect(detectInstallPlatform(userAgent)).toBe(platform);
  });
});
