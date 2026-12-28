// Draws the monthly recap card onto a canvas. The same canvas is the preview
// and the shared image, so what someone sees is exactly what they send.
import type { MonthRecap, RecapShare } from "@/lib/monthRecap";

export const RECAP_WIDTH = 1080;
export const RECAP_HEIGHT = 1350;

const MARGIN = 88;
const CONTENT_WIDTH = RECAP_WIDTH - MARGIN * 2;
const RIGHT = RECAP_WIDTH - MARGIN;
const HEADLINE_LINE = 104;
const BAR_TOP = 610;
const BAR_HEIGHT = 28;
const BAR_GAP = 8;
const ROWS_TOP = 728;
const ROW_HEIGHT = 88;

export interface RecapTheme {
  fontFamily: string;
  background: string;
  ink: string;
  muted: string;
  accent: string;
}

export interface RecapText {
  month: string;
  headline: string;
  /** Right-hand value of a category row: a percentage, or an amount when shown. */
  rowValue: (share: RecapShare) => string;
  footer: string;
  site: string;
}

type Ctx = CanvasRenderingContext2D;

function wrapLines(ctx: Ctx, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  return [...lines, line];
}

function fitText(ctx: Ctx, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  const chars = Array.from(text);
  while (chars.length > 1 && ctx.measureText(`${chars.join("")}…`).width > maxWidth) chars.pop();
  return `${chars.join("").trimEnd()}…`;
}

function drawBar(ctx: Ctx, recap: MonthRecap) {
  const available = CONTENT_WIDTH - BAR_GAP * (recap.shares.length - 1);
  // Slivers keep a visible width; the scale absorbs it so the bar still ends at the margin.
  const widths = recap.shares.map((s) => Math.max((s.total / recap.total) * available, BAR_HEIGHT));
  const scale = available / widths.reduce((a, b) => a + b, 0);
  let x = MARGIN;
  recap.shares.forEach((share, i) => {
    const width = widths[i] * scale;
    ctx.fillStyle = share.color;
    ctx.beginPath();
    ctx.roundRect(x, BAR_TOP, width, BAR_HEIGHT, BAR_HEIGHT / 2);
    ctx.fill();
    x += width + BAR_GAP;
  });
}

function drawRow(ctx: Ctx, share: RecapShare, value: string, y: number, theme: RecapTheme) {
  ctx.fillStyle = share.color;
  ctx.beginPath();
  ctx.arc(MARGIN + 14, y - 15, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = `600 44px ${theme.fontFamily}`;
  ctx.fillStyle = theme.ink;
  ctx.textAlign = "right";
  ctx.fillText(value, RIGHT, y);
  const valueWidth = ctx.measureText(value).width;

  ctx.font = `500 44px ${theme.fontFamily}`;
  ctx.textAlign = "left";
  ctx.fillText(fitText(ctx, share.name, CONTENT_WIDTH - 56 - valueWidth - 32), MARGIN + 56, y);
}

export function drawRecap(canvas: HTMLCanvasElement, recap: MonthRecap, text: RecapText, theme: RecapTheme) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser can't draw the recap image");
  canvas.width = RECAP_WIDTH;
  canvas.height = RECAP_HEIGHT;

  ctx.fillStyle = theme.background;
  ctx.fillRect(0, 0, RECAP_WIDTH, RECAP_HEIGHT);
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  ctx.font = `500 44px ${theme.fontFamily}`;
  ctx.fillStyle = theme.accent;
  ctx.fillText(text.month, MARGIN, 140);

  // Sits on the bar, growing upward, so one line or three both look anchored.
  ctx.font = `600 88px ${theme.fontFamily}`;
  ctx.fillStyle = theme.ink;
  const lines = wrapLines(ctx, text.headline, CONTENT_WIDTH).slice(0, 3).map((l) => fitText(ctx, l, CONTENT_WIDTH));
  lines.forEach((line, i) => ctx.fillText(line, MARGIN, BAR_TOP - 76 - (lines.length - 1 - i) * HEADLINE_LINE));

  drawBar(ctx, recap);
  recap.shares.forEach((s, i) => drawRow(ctx, s, text.rowValue(s), ROWS_TOP + i * ROW_HEIGHT, theme));

  ctx.font = `500 36px ${theme.fontFamily}`;
  ctx.fillStyle = theme.muted;
  ctx.fillText(text.footer, MARGIN, RECAP_HEIGHT - MARGIN);
  ctx.textAlign = "right";
  ctx.fillText(text.site, RIGHT, RECAP_HEIGHT - MARGIN);
}
