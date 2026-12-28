// Draws the app icon and writes every size to /public.
// Run with: node scripts/generate-icons.mjs
import { writeFile } from "fs/promises";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import sharp from "sharp";

const publicDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public");

// The hero tokens from app/globals.css; BACKGROUND is also BRAND_COLOR in lib/brand.ts.
const BACKGROUND = "#2a1a4a";
const RING = "#d2beff";
const AREA = "#8d6fe0";
const OUTLINE = "#ffffff";

const SIZE = 512;
const CORNER_RADIUS = 116;

/** An "O" for Outlay, filled by the running total of a month. */
function mark(ring, area) {
  return `<clipPath id="inside"><circle cx="256" cy="256" r="116"/></clipPath>
  <circle cx="256" cy="256" r="150" fill="none" stroke="${ring}" stroke-width="34"/>
  <path clip-path="url(#inside)" d="M120 318L206 286L262 278L392 168V400H120Z" fill="${area}"/>`;
}

function svg(content, viewBox = `0 0 ${SIZE} ${SIZE}`) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="${viewBox}">
  ${content}
</svg>
`;
}

const background = (radius) => `<rect width="${SIZE}" height="${SIZE}" rx="${radius}" fill="${BACKGROUND}"/>`;
const colourMark = mark(RING, AREA);

const rounded = svg(`${background(CORNER_RADIUS)}\n  ${colourMark}`);
// Phones cut these to their own shape, so the background runs to the edges and
// the mark stays inside the central 80% that is never cut off.
const fullBleed = svg(`${background(0)}\n  ${colourMark}`);
// Android draws the status-bar icon from its outline alone, so no background,
// and cropped close because it is shown very small.
const outline = svg(mark(OUTLINE, OUTLINE), "76 76 360 360");

const pngs = [
  { file: "icon-192.png", size: 192, source: rounded },
  { file: "icon-512.png", size: 512, source: rounded },
  { file: "icon-maskable-192.png", size: 192, source: fullBleed },
  { file: "icon-maskable-512.png", size: 512, source: fullBleed },
  { file: "apple-touch-icon.png", size: 180, source: fullBleed },
  { file: "notification-badge.png", size: 96, source: outline },
  // Only the Android build uses this one: the status bar and themed home screens.
  { file: "../android/icon-monochrome.png", size: 512, source: svg(mark(OUTLINE, OUTLINE)) },
];

await writeFile(join(publicDir, "icon.svg"), rounded);
await Promise.all(
  pngs.map(({ file, size, source }) =>
    sharp(Buffer.from(source)).resize(size, size).png().toFile(join(publicDir, file)),
  ),
);
console.log(`Wrote icon.svg and ${pngs.length} PNGs`);
