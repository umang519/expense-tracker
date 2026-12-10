import { chartAxis } from "@/lib/adminChart";
import { formatChartDay } from "@/lib/adminFormat";
import { adm } from "./styles";

interface SignupDay {
  date: string;
  count: number;
}

const PLOT_HEIGHT_CLASS = "h-44";
// Bars are capped at 24px (max-w-6) so wide screens get air, not slabs.
const TOOLTIP_EDGE_SLOTS = 2;

function signupsLabel(count: number): string {
  return `${count} ${count === 1 ? "signup" : "signups"}`;
}

/** Index of the first tallest bar, or -1 when nobody signed up. */
function peakIndex(days: SignupDay[]): number {
  let best = -1;
  let bestCount = 0;
  days.forEach((d, i) => {
    if (d.count > bestCount) {
      best = i;
      bestCount = d.count;
    }
  });
  return best;
}

/**
 * Daily signups as columns. Pure server markup: hover tooltips are CSS-only,
 * and the full data is also available as a table for keyboard/screen-reader use.
 */
export default function SignupsChart({ days }: { days: SignupDay[] }) {
  const axis = chartAxis(Math.max(0, ...days.map((d) => d.count)));
  const peak = peakIndex(days);
  const total = days.reduce((sum, d) => sum + d.count, 0);
  const first = days[0];
  const last = days[days.length - 1];

  return (
    <section className={`${adm.panel} p-4 lg:p-6`} aria-labelledby="signups-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="signups-heading" className={adm.sectionTitle}>
          Signups per day
        </h2>
        {first && last && (
          <p className="text-xs text-adm-muted">
            {formatChartDay(first.date)} to {formatChartDay(last.date)}, {signupsLabel(total)}
          </p>
        )}
      </div>

      <div className="mt-8 flex gap-3">
        <div className={`relative ${PLOT_HEIGHT_CLASS} w-6 shrink-0`} aria-hidden="true">
          {axis.ticks.map((tick) => (
            <span
              key={tick}
              className="absolute right-0 translate-y-1/2 text-[11px] leading-none tabular-nums text-adm-muted"
              style={{ bottom: `${(tick / axis.max) * 100}%` }}
            >
              {tick}
            </span>
          ))}
        </div>

        <div className="min-w-0 flex-1">
          <div className={`relative ${PLOT_HEIGHT_CLASS}`} aria-hidden="true">
            {axis.ticks.map((tick) => (
              <div
                key={tick}
                className="absolute inset-x-0 border-t border-adm-line"
                style={{ bottom: `${(tick / axis.max) * 100}%` }}
              />
            ))}
            <ol className="absolute inset-0 flex">
              {days.map((day, index) => (
                <SignupColumn
                  key={day.date}
                  day={day}
                  index={index}
                  axisMax={axis.max}
                  isPeak={index === peak}
                  edge={edgeOf(index, days.length)}
                />
              ))}
            </ol>
          </div>

          <ol className="mt-2 flex" aria-hidden="true">
            {days.map((day, index) => (
              <li
                key={day.date}
                className={`flex-1 text-center text-[11px] tabular-nums text-adm-muted ${index % 2 === 1 ? "max-sm:invisible" : ""}`}
              >
                {Number(day.date.slice(8))}
              </li>
            ))}
          </ol>
        </div>
      </div>

      <details className="mt-5 text-sm">
        <summary className={`inline-block cursor-pointer rounded ${adm.link}`}>View as table</summary>
        <table className="mt-3 w-full max-w-sm">
          <thead>
            <tr className="border-b border-adm-line text-left text-xs text-adm-muted">
              <th className="py-2 font-medium">Day</th>
              <th className="py-2 text-right font-medium">Signups</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-adm-line">
            {days.map((day) => (
              <tr key={day.date}>
                <td className="py-1.5">{formatChartDay(day.date, { weekday: true })}</td>
                <td className="py-1.5 text-right tabular-nums">{day.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

type Edge = "start" | "middle" | "end";

function edgeOf(index: number, length: number): Edge {
  if (index < TOOLTIP_EDGE_SLOTS) return "start";
  if (index >= length - TOOLTIP_EDGE_SLOTS) return "end";
  return "middle";
}

// Keeps the tooltip inside the plot at both ends instead of clipping off-screen.
const TOOLTIP_ALIGN: Record<Edge, string> = {
  start: "left-0",
  middle: "left-1/2 -translate-x-1/2",
  end: "right-0",
};

interface ColumnProps {
  day: SignupDay;
  index: number;
  axisMax: number;
  isPeak: boolean;
  edge: Edge;
}

function SignupColumn({ day, index, axisMax, isPeak, edge }: ColumnProps) {
  const heightPct = (day.count / axisMax) * 100;
  return (
    <li className="group relative flex h-full flex-1 items-end justify-center rounded-sm px-px hover:bg-adm-sunken">
      {day.count > 0 ? (
        <div
          className="adm-bar w-full max-w-6 rounded-t-[4px] bg-adm-bar"
          style={{ height: `${heightPct}%`, ["--adm-bar-index" as string]: index }}
        />
      ) : (
        <div className="h-0.5 w-full max-w-6 bg-adm-line-strong" />
      )}

      {isPeak && (
        <span
          className="absolute left-1/2 -translate-x-1/2 text-[11px] font-medium leading-none tabular-nums text-adm-ink group-hover:invisible"
          style={{ bottom: `calc(${heightPct}% + 4px)` }}
        >
          {day.count}
        </span>
      )}

      <div
        role="tooltip"
        className={`pointer-events-none absolute z-10 hidden whitespace-nowrap rounded-md bg-adm-ink px-2.5 py-1.5 text-xs text-adm-canvas shadow-lg group-hover:block ${TOOLTIP_ALIGN[edge]}`}
        style={{ bottom: `calc(${heightPct}% + 8px)` }}
      >
        <p className="font-semibold tabular-nums">{signupsLabel(day.count)}</p>
        <p className="opacity-70">{formatChartDay(day.date, { weekday: true })}</p>
      </div>
    </li>
  );
}
