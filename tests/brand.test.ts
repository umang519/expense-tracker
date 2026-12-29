import { existsSync, readFileSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";
import { BRAND_COLOR, EMAIL_COLORS } from "@/lib/brand";
import { accountDisabledEmail, otpEmail } from "@/lib/email";

const root = path.resolve(import.meta.dirname, "..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");

// Width and height sit at fixed offsets in every PNG's header.
function pngSize(file: string): string {
  const png = readFileSync(path.join(root, "public", file));
  return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
}

describe("app icons and launch screen", () => {
  it("every manifest icon exists at the size it claims", () => {
    for (const icon of manifest().icons ?? []) {
      expect(pngSize(icon.src), icon.src).toBe(icon.sizes);
    }
  });

  it("the header, icon and offline page share the launch screen's colour", () => {
    expect(read("app/globals.css")).toContain(`--app-hero: ${BRAND_COLOR};`);
    expect(read("public/icon.svg")).toContain(BRAND_COLOR);
    expect(read("public/offline.html")).toContain(`background: ${BRAND_COLOR};`);
  });

  it("emails use the app's light colours and no others", () => {
    const light = read("app/globals.css").match(/\.app-shell \{([^}]+)\}/)![1];
    const appColors = light.match(/#[0-9a-f]{6}/g)!;
    for (const color of Object.values(EMAIL_COLORS)) expect(appColors).toContain(color);

    const emails = otpEmail("123456", "Enter this code.").html + accountDisabledEmail("Spam").html;
    for (const color of emails.match(/#[0-9a-f]{3,6}\b/gi)!) expect(Object.values(EMAIL_COLORS)).toContain(color);
  });

  it("every file the service worker needs at install exists", () => {
    // One missing file fails the whole install, which would silently end offline support.
    const list = read("public/sw.js").match(/addAll\(\[(.+?)\]\)/)?.[1] ?? "";
    const files = [...list.matchAll(/"(.+?)"/g)].map((match) => match[1]);
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) expect(existsSync(path.join(root, "public", file)), file).toBe(true);
  });
});
