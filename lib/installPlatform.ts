export type InstallPlatform = "ios" | "android" | "other";

/**
 * Which set of "add to home screen" steps fits this browser. Only picks help
 * text, so a wrong guess is harmless. iPads report themselves as Macs and come
 * out as "other".
 */
export function detectInstallPlatform(userAgent: string): InstallPlatform {
  if (/iPhone|iPad|iPod/.test(userAgent)) return "ios";
  if (/Android/.test(userAgent)) return "android";
  return "other";
}
