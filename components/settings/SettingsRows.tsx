import Link from "next/link";
import type { ReactNode } from "react";

export function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = `settings-${title.toLowerCase().replaceAll(" ", "-")}`;
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-[13px] font-semibold text-app-muted">{title}</h2>
      {children}
    </section>
  );
}

const ROW = "flex min-h-14 w-full items-center gap-3 py-2 text-left";

function RowContent({ label, value }: { label: string; value?: string }) {
  return (
    <>
      <span className="shrink-0 text-[15px] font-semibold text-app-ink">{label}</span>
      <span className="min-w-0 flex-1 truncate text-right text-sm text-app-muted">{value}</span>
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-app-muted">
        <path d="M9 5l7 7-7 7" />
      </svg>
    </>
  );
}

/** A setting that opens a sheet, with its current value on the right. */
export function RowButton({ label, value, onClick }: { label: string; value?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={ROW}>
      <RowContent label={label} value={value} />
    </button>
  );
}

export function RowLink({ label, value, href }: { label: string; value?: string; href: string }) {
  return (
    <Link href={href} className={ROW}>
      <RowContent label={label} value={value} />
    </Link>
  );
}
