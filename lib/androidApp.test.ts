import { readFileSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { ANDROID_PACKAGE, buildAssetLinks, parseCertFingerprints } from "./androidApp";
import { BRAND_COLOR } from "./brand";
import { SITE_URL } from "./siteLinks";

const A = Array(32).fill("AB").join(":");
const B = Array(32).fill("01").join(":");

describe("parseCertFingerprints", () => {
  it("reads several, ignoring spaces and letter case", () => {
    expect(parseCertFingerprints(` ${A.toLowerCase()} , ${B},`)).toEqual([A, B]);
  });

  it("is empty when nothing is set", () => {
    expect(parseCertFingerprints(undefined)).toEqual([]);
    expect(parseCertFingerprints("")).toEqual([]);
  });

  it("rejects a malformed one", () => {
    expect(() => parseCertFingerprints(`${A},AB:CD`)).toThrow("AB:CD");
  });
});

describe("buildAssetLinks", () => {
  it("vouches for nothing without a certificate", () => {
    expect(buildAssetLinks([])).toEqual([]);
  });

  it("names our app and its certificates", () => {
    expect(buildAssetLinks([A])[0].target).toEqual({
      namespace: "android_app",
      package_name: ANDROID_PACKAGE,
      sha256_cert_fingerprints: [A],
    });
  });
});

it("the Android build uses the same package name and colour as the site", () => {
  const settings = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../android/twa-manifest.json"), "utf8"));
  expect(settings.packageId).toBe(ANDROID_PACKAGE);
  expect(settings.themeColor).toBe(BRAND_COLOR);
  expect(settings.backgroundColor).toBe(BRAND_COLOR);
});

// Sign-ins belong to one address, so changing it after release signs every app user out.
it("the Android app opens the permanent web address", () => {
  const settings = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../android/twa-manifest.json"), "utf8"));
  expect(settings.host).toBe("useoutlay.vercel.app");
  expect(SITE_URL).toBe(`https://${settings.host}`);
});
