// Draws the picture that apps such as WhatsApp show under a shared link.
// Run with: node scripts/generate-link-preview.mjs
// It uses Playwright's browser because the headline needs the app's own font.
import { readFile } from "fs/promises";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import { chromium } from "@playwright/test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const WIDTH = 1200;
const HEIGHT = 630;

// The hero tokens from app/globals.css.
const COLORS = { background: "#2a1a4a", ink: "#ffffff", line: "#d2beff", area: "#3b2763", pace: "#8d78bd" };

// Made-up spending on each day so far, against a budget for the month.
const SPENDING = [1200, 340, 860, 0, 2500, 420, 180, 1350, 0, 3200, 540, 260, 980, 1650, 2400, 0, 760, 1240];
const BUDGET = 40_000;
const DAYS_IN_MONTH = 30;
const BUDGET_TOP = 400;

const x = (day) => (day / DAYS_IN_MONTH) * WIDTH;
const y = (amount) => HEIGHT - (amount / BUDGET) * (HEIGHT - BUDGET_TOP);

function curve() {
  let total = 0;
  const points = SPENDING.map((amount, index) => [x(index + 1), y((total += amount))]);
  const line = `M0 ${HEIGHT}${points.map(([px, py]) => `L${px} ${py}`).join("")}`;
  const [todayX, todayY] = points[points.length - 1];
  return `<svg class="curve" width="${WIDTH}" height="${HEIGHT}" fill="none">
    <path d="${line}L${todayX} ${HEIGHT}Z" fill="${COLORS.area}"/>
    <path d="M0 ${HEIGHT}L${WIDTH} ${y(BUDGET)}" stroke="${COLORS.pace}" stroke-width="3" stroke-dasharray="6 10"/>
    <path d="${line}" stroke="${COLORS.line}" stroke-width="5" stroke-linejoin="round"/>
    <circle cx="${todayX}" cy="${todayY}" r="11" fill="${COLORS.ink}"/>
  </svg>`;
}

/** Everything that matters stays in the middle 630px: some apps crop the picture to a square. */
function page(font, icon) {
  return `<style>
    @font-face { font-family: Manrope; src: url(data:font/woff2;base64,${font}); font-weight: 200 800; }
    body { margin: 0; width: ${WIDTH}px; height: ${HEIGHT}px; background: ${COLORS.background}; color: ${COLORS.ink};
      font-family: Manrope; font-weight: 600; text-align: center; }
    .curve { position: absolute; inset: 0; }
    .content { position: relative; padding-top: 84px; }
    .brand { display: flex; align-items: center; justify-content: center; gap: 14px; font-size: 40px; }
    .brand svg { width: 72px; height: 72px; }
    h1 { margin: 22px 0 0; font-size: 76px; font-weight: 600; line-height: 1.1; letter-spacing: -0.03em; }
  </style>
  ${curve()}
  <div class="content">
    <div class="brand">${icon}<span>Outlay</span></div>
    <h1>Know what you<br>can spend today</h1>
  </div>`;
}

const [font, icon] = await Promise.all([
  readFile(join(root, "app/fonts/manrope-latin.woff2"), "base64"),
  readFile(join(root, "public/icon.svg"), "utf8"),
]);
const browser = await chromium.launch();
try {
  const tab = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
  await tab.setContent(page(font, icon));
  await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: join(root, "app/opengraph-image.png") });
} finally {
  await browser.close();
}
console.log("Wrote app/opengraph-image.png");
