export const ANDROID_PACKAGE = "io.github.umang519.outlay";

const FINGERPRINT = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/;

/**
 * The SHA-256 signing certificates allowed to open this site full screen, from
 * a comma-separated list. Throws on a malformed one: Android would silently
 * show a browser bar in the app instead.
 */
export function parseCertFingerprints(value: string | undefined): string[] {
  const fingerprints = (value ?? "").split(",").map((part) => part.trim().toUpperCase()).filter(Boolean);
  const invalid = fingerprints.find((fingerprint) => !FINGERPRINT.test(fingerprint));
  if (invalid) throw new Error(`ANDROID_CERT_SHA256 has an invalid fingerprint: ${invalid}`);
  return fingerprints;
}

/** Digital Asset Links: proves to Android that the app and this site have the same owner. */
export function buildAssetLinks(fingerprints: string[]) {
  if (fingerprints.length === 0) return [];
  return [
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: { namespace: "android_app", package_name: ANDROID_PACKAGE, sha256_cert_fingerprints: fingerprints },
    },
  ];
}
