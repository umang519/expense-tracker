import RowMenu from "@/components/RowMenu";
import { formatAmount } from "@/lib/format";
import type { RecurringFrequency } from "@/lib/recurring";
import type { RecurringRow } from "@/lib/recurringOverview";
import type { RecurringEntry } from "@/lib/types";

interface Props {
  rows: RecurringRow[];
  currency: string;
  onEdit: (entry: RecurringEntry) => void;
  onSetActive: (id: string, isActive: boolean) => void;
  onDelete: (id: string) => void;
}

const FREQUENCY_LABEL: Record<RecurringFrequency, string> = {
  monthly: "Monthly",
  weekly: "Weekly",
  weekdays: "Weekdays",
};

const SECTIONS = [
  { status: "active", title: "Coming up" },
  { status: "paused", title: "Paused" },
  { status: "ended", title: "Ended" },
] as const;

function shortDay(date: Date): string {
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
}

function longDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

function describe({ entry, status, nextDate, missed }: RecurringRow): string {
  const parts = [FREQUENCY_LABEL[entry.frequency]];
  // Without a note the category is already the row's title.
  if (entry.note && entry.categoryId) parts.unshift(entry.categoryId.name);
  if (status === "active" && nextDate) parts.push(`next ${shortDay(nextDate)}`);
  if (entry.endDate) parts.push(`${status === "ended" ? "ended" : "until"} ${longDay(entry.endDate)}`);
  if (missed > 0) parts.push(`resuming logs ${missed} missed`);
  // Wrap between the parts, not inside a date.
  return parts.map((part) => part.replaceAll(" ", "\u00a0")).join(" · ");
}

export default function RecurringRows({ rows, ...actions }: Props) {
  return (
    <div className="space-y-6">
      {SECTIONS.map(({ status, title }) => {
        const items = rows.filter((row) => row.status === status);
        if (items.length === 0) return null;
        return (
          <section key={status} aria-labelledby={`recurring-${status}`}>
            <h2 id={`recurring-${status}`} className="text-[13px] font-semibold text-app-muted">{title}</h2>
            <ul>
              {items.map((row) => <Row key={row.entry._id} row={row} {...actions} />)}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function Row({ row, currency, onEdit, onSetActive, onDelete }: Omit<Props, "rows"> & { row: RecurringRow }) {
  const { entry, status } = row;
  const isActive = status === "active";
  return (
    <li className="flex min-h-16 items-center gap-3 py-1.5">
      <span
        aria-hidden="true"
        className="h-3 w-3 shrink-0 rounded-full bg-app-muted"
        style={entry.categoryId ? { backgroundColor: entry.categoryId.color } : undefined}
      />
      <div className="min-w-0 flex-1">
        <p className={`truncate text-[15px] font-semibold ${isActive ? "text-app-ink" : "text-app-muted"}`}>
          {entry.note || entry.categoryId?.name || "No category"}
        </p>
        <p className="text-[13px] text-app-muted">{describe(row)}</p>
        {!entry.categoryId && (
          <p className="text-[13px] text-app-danger">Its category was deleted. Edit it to pick another.</p>
        )}
      </div>
      <span
        className={`shrink-0 text-[15px] font-semibold tabular-nums ${isActive ? "text-app-ink" : "text-app-muted"}`}
      >
        {formatAmount(entry.amount, currency)}
      </span>
      <RowMenu
        confirmText="Delete this recurring expense? What it already logged stays."
        onEdit={() => onEdit(entry)}
        onDelete={() => onDelete(entry._id)}
        extra={
          status === "ended"
            ? undefined
            : {
                label: isActive ? "Pause" : "Resume",
                icon: <ToggleIcon isActive={isActive} />,
                onSelect: () => onSetActive(entry._id, !isActive),
              }
        }
      />
    </li>
  );
}

function ToggleIcon({ isActive }: { isActive: boolean }) {
  return (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d={isActive ? "M8 5v14M16 5v14" : "M7 4l12 8-12 8z"} />
    </svg>
  );
}
