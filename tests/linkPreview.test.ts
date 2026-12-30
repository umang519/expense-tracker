import { statSync } from "fs";
import path from "path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { BRAND_COLOR } from "@/lib/brand";

const image = path.resolve(import.meta.dirname, "../app/opengraph-image.png");
// Chat apps can skip a heavy picture; WhatsApp is the strictest we care about.
const MAX_BYTES = 300_000;

describe("the picture under a shared link", () => {
  it("is the standard size and light enough for chat apps", async () => {
    const { width, height, format } = await sharp(image).metadata();
    expect({ width, height, format }).toEqual({ width: 1200, height: 630, format: "png" });
    expect(statSync(image).size).toBeLessThan(MAX_BYTES);
  });

  it("uses the brand colour", async () => {
    const corner = await sharp(image).extract({ left: 0, top: 0, width: 1, height: 1 }).removeAlpha().raw().toBuffer();
    expect(`#${corner.toString("hex")}`).toBe(BRAND_COLOR);
  });
});
