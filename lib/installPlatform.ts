export type InstallPlatform = "iphone" | "ipad" | "android" | "other";

/**
 * Which set of "add to home screen" steps fits this browser. Only picks help
 * text, so a wrong guess is harmless.
 *
 * iPads normally send the same user agent as a Mac; only their touch screen
 * gives them away, and only in the browser (navigator.maxTouchPoints). Without
 * it, on the server, they come out as "other". Macs report 0, or 1 when a
 * developer tool imitates touch.
 */
export function detectInstallPlatform(userAgent: string, maxTouchPoints = 0): InstallPlatform {
  if (/iPhone|iPod/.test(userAgent)) return "iphone";
  if (/iPad/.test(userAgent)) return "ipad";
  if (/Macintosh/.test(userAgent) && maxTouchPoints > 1) return "ipad";
  if (/Android/.test(userAgent)) return "android";
  return "other";
}
