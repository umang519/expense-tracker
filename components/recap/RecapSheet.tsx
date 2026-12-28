"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMonthExpenses } from "@/components/month/useMonthData";
import { formatAmount, monthLabel } from "@/lib/format";
import { buildMonthRecap, type MonthRecap } from "@/lib/monthRecap";
import { todayInIndia } from "@/lib/today";
import { drawRecap, RECAP_HEIGHT, RECAP_WIDTH, type RecapText, type RecapTheme } from "./drawRecap";

interface Props {
  month: string;
  currency: string;
  onClose: () => void;
}

function readTheme(element: HTMLElement): RecapTheme {
  const style = getComputedStyle(element);
  const token = (name: string) => style.getPropertyValue(`--app-${name}`).trim();
  return {
    fontFamily: style.fontFamily,
    background: token("hero"),
    ink: token("hero-ink"),
    muted: token("hero-muted"),
    accent: token("hero-line"),
  };
}

function recapText(recap: MonthRecap, month: string, currency: string, showAmounts: boolean): RecapText {
  const top = recap.shares[0];
  const days = recap.noSpendDays;
  return {
    month: monthLabel(month),
    headline: showAmounts
      ? `I spent ${formatAmount(recap.total, currency)}, the most on ${top.name}`
      : `${top.percent} of my spending went on ${top.name}`,
    rowValue: (share) => (showAmounts ? formatAmount(share.total, currency) : share.percent),
    footer: days > 0 ? `${days} no-spend ${days === 1 ? "day" : "days"}` : "",
    site: "Made with Outlay",
  };
}

function canShareFile(file: File): boolean {
  return typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
}

function saveFile(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  URL.revokeObjectURL(url);
}

export default function RecapSheet({ month, currency, onClose }: Props) {
  const { data: expenses, isError } = useMonthExpenses(month);
  // Amounts are private by default: this image is meant to leave the app.
  const [showAmounts, setShowAmounts] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const recap = useMemo(
    () => (expenses ? buildMonthRecap({ month, today: todayInIndia(), expenses }) : null),
    [expenses, month]
  );
  const text = useMemo(
    () => (recap ? recapText(recap, month, currency, showAmounts) : null),
    [recap, month, currency, showAmounts]
  );

  // The file is prepared as soon as the card is drawn: browsers only allow
  // sharing straight from a tap, so there's no time to build it afterwards.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !recap || !text) return;
    let cancelled = false;
    const theme = readTheme(canvas);

    async function draw(target: HTMLCanvasElement, data: MonthRecap, words: RecapText) {
      // Canvas doesn't wait for web fonts; ₹ lives in a separate font file from the letters.
      await Promise.all(["500", "600"].map((w) => document.fonts.load(`${w} 44px ${theme.fontFamily}`, "A₹")));
      if (cancelled) return;
      drawRecap(target, data, words, theme);
      target.toBlob((blob) => {
        if (cancelled) return;
        if (blob) setFile(new File([blob], `outlay-${month}.png`, { type: "image/png" }));
        else setError("The image couldn't be created. Close this and try again.");
      }, "image/png");
    }

    draw(canvas, recap, text).catch(() => {
      if (!cancelled) setError("The image couldn't be created. Close this and try again.");
    });
    return () => {
      cancelled = true;
    };
  }, [recap, text, month]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function toggleAmounts(checked: boolean) {
    setFile(null); // never leave the previous version shareable while the new one draws
    setShowAmounts(checked);
  }

  async function share(image: File) {
    setError("");
    try {
      await navigator.share({ files: [image] });
    } catch (err) {
      // Closing the system share sheet rejects with AbortError; that's not a failure.
      if (err instanceof DOMException && err.name === "AbortError") return;
      setError("Sharing didn't work. Save the image and share it from your gallery.");
    }
  }

  const shareable = file !== null && canShareFile(file);
  const isEmpty = expenses !== undefined && recap === null;

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/60" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="recap-title"
        className="mx-auto flex max-h-[94dvh] w-full max-w-lg flex-col rounded-t-[28px] bg-app-surface text-app-ink"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between pl-5 pr-2.5 pt-3">
          <h2 id="recap-title" className="text-lg font-semibold">Share your month</h2>
          <button type="button" autoFocus onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center text-app-muted">
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="min-h-0 overflow-y-auto px-5 py-3">
          {isError && <p role="alert" className="py-8 text-center text-sm text-app-danger">This month didn&apos;t load. Check your connection and try again.</p>}
          {isEmpty && <p className="py-8 text-center text-sm text-app-muted">There are no expenses in this month to share.</p>}
          {!isError && !isEmpty && (
            <canvas
              ref={canvasRef}
              width={RECAP_WIDTH}
              height={RECAP_HEIGHT}
              role="img"
              aria-label={text ? `Recap card: ${text.month}. ${text.headline}.` : "Preparing your recap card"}
              className="mx-auto block max-h-[56dvh] max-w-full rounded-2xl bg-app-hero"
            />
          )}
        </div>

        {recap && (
          <div className="shrink-0 px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            <label className="flex min-h-12 items-center justify-between gap-4 text-[15px]">
              <span>
                Show amounts
                <span className="block text-[13px] text-app-muted">Off: only percentages are shared</span>
              </span>
              <input
                type="checkbox"
                checked={showAmounts}
                onChange={(e) => toggleAmounts(e.target.checked)}
                className="h-6 w-6 shrink-0 accent-app-accent-fill"
              />
            </label>
            {error && <p role="alert" className="mt-2 text-sm text-app-danger">{error}</p>}
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                disabled={!file}
                onClick={() => file && saveFile(file)}
                className={`h-[3.25rem] flex-1 rounded-2xl text-[15px] font-semibold disabled:opacity-50 ${
                  shareable ? "border border-app-accent text-app-accent" : "bg-app-accent-fill text-white"
                }`}
              >
                Save image
              </button>
              {shareable && (
                <button
                  type="button"
                  onClick={() => share(file)}
                  className="h-[3.25rem] flex-1 rounded-2xl bg-app-accent-fill text-[15px] font-semibold text-white"
                >
                  Share
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
