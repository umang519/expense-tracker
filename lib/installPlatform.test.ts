import { describe, expect, it } from "vitest";
import { detectInstallPlatform } from "./installPlatform";

// Safari on a Mac and, by default, on an iPad send exactly this.
const MAC_OR_IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15";

describe("detectInstallPlatform", () => {
  it.each([
    ["iphone", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1"],
    ["ipad", "Mozilla/5.0 (iPad; CPU OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1"],
    ["android", "Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36"],
    ["other", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36"],
    ["other", ""],
  ])("%s", (platform, userAgent) => {
    expect(detectInstallPlatform(userAgent)).toBe(platform);
  });

  it("tells an iPad from a Mac by its touch screen", () => {
    expect(detectInstallPlatform(MAC_OR_IPAD, 5)).toBe("ipad");
    expect(detectInstallPlatform(MAC_OR_IPAD, 0)).toBe("other");
    // Chrome on a Mac, with its phone preview on.
    expect(detectInstallPlatform(MAC_OR_IPAD, 1)).toBe("other");
    // The server never learns about touch.
    expect(detectInstallPlatform(MAC_OR_IPAD)).toBe("other");
  });

  it("doesn't take a Windows touch screen for an iPad", () => {
    expect(detectInstallPlatform("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/143.0.0.0 Safari/537.36", 10)).toBe("other");
  });
});
