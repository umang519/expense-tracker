import Link from "next/link";
import { adm } from "./styles";
import { ChevronLeftIcon, ChevronRightIcon } from "./AdminIcons";

interface Props {
  page: number;
  totalPages: number;
  /** Builds the URL for a page number, preserving the current filters. */
  hrefFor: (page: number) => string;
  previousLabel?: string;
  nextLabel?: string;
}

export default function Pagination({ page, totalPages, hrefFor, previousLabel = "Previous", nextLabel = "Next" }: Props) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-3">
      <PageLink href={page > 1 ? hrefFor(page - 1) : null} direction="previous" label={previousLabel} />
      <p className="text-sm text-adm-muted tabular-nums">
        Page {page} of {totalPages}
      </p>
      <PageLink href={page < totalPages ? hrefFor(page + 1) : null} direction="next" label={nextLabel} />
    </nav>
  );
}

function PageLink({ href, direction, label }: { href: string | null; direction: "previous" | "next"; label: string }) {
  const content =
    direction === "previous" ? (
      <>
        <ChevronLeftIcon />
        {label}
      </>
    ) : (
      <>
        {label}
        <ChevronRightIcon />
      </>
    );
  if (!href) {
    return (
      <span aria-disabled="true" className={`${adm.button} opacity-50`}>
        {content}
      </span>
    );
  }
  return (
    <Link href={href} className={adm.button}>
      {content}
    </Link>
  );
}
