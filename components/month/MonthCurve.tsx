import type { MonthPace } from "@/lib/monthPace";

const WIDTH = 342;
const HEIGHT = 112;
const BASELINE = 108;
const TOP = 8;
// A "today" label this close to either end would overlap the end labels.
const LABEL_CLEARANCE = 0.16;

interface Props {
  pace: MonthPace;
  /** Spoken description; the figures it draws are already printed above it. */
  label: string;
}

/** Running total for the month, drawn against an even spend of the budget. */
export default function MonthCurve({ pace, label }: Props) {
  const { points, budget, total, daysInMonth, todayDay } = pace;
  const top = Math.max(budget ?? 0, total);
  const isEmptyPastOrFuture = total === 0 && todayDay === null;
  if (top === 0 || isEmptyPastOrFuture) return null;

  const x = (day: number) => (day / daysInMonth) * WIDTH;
  const y = (amount: number) => BASELINE - (amount / top) * (BASELINE - TOP);

  const last = points[points.length - 1];
  const line = [
    `M0 ${BASELINE}`,
    ...points.map((p) => `L${x(p.day).toFixed(1)} ${y(p.total).toFixed(1)}`),
  ].join("");
  const todayAt = todayDay === null ? null : todayDay / daysInMonth;

  return (
    <div>
      <svg
        role="img"
        aria-label={label}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="block w-full overflow-visible"
        fill="none"
      >
        <path d={`${line}L${x(last.day).toFixed(1)} ${BASELINE}Z`} className="fill-app-hero-area" />
        {/* After the area, so the pace stays visible once spending is above it. */}
        {budget !== null && (
          <path
            d={`M0 ${BASELINE}L${WIDTH} ${y(budget)}`}
            className="stroke-app-hero-pace"
            strokeWidth={1.5}
            strokeDasharray="3 5"
          />
        )}
        <path
          d={line}
          className="stroke-app-hero-line"
          strokeWidth={2.5}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <circle cx={x(last.day)} cy={y(last.total)} r={5} className="fill-app-hero-ink" />
      </svg>

      <div aria-hidden="true" className="relative mt-1.5 h-4 text-xs text-app-hero-muted">
        {(todayAt === null || todayAt > LABEL_CLEARANCE) && <span className="absolute left-0">1</span>}
        {todayAt !== null && (
          <span
            className="absolute font-semibold text-app-hero-ink"
            style={{ left: `${todayAt * 100}%`, transform: `translateX(-${todayAt * 100}%)` }}
          >
            Today
          </span>
        )}
        {(todayAt === null || todayAt < 1 - LABEL_CLEARANCE) && (
          <span className="absolute right-0">{daysInMonth}</span>
        )}
      </div>
    </div>
  );
}
