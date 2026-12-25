"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import AddExpenseButton from "./AddExpenseButton";

function HomeIcon({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="w-5 h-5"
      stroke="currentColor"
      strokeWidth={active ? 2.5 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
    </svg>
  );
}

function TagIcon({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="w-5 h-5"
      stroke="currentColor"
      strokeWidth={active ? 2.5 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z" />
    </svg>
  );
}

function ArrowsIcon({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="w-5 h-5"
      stroke="currentColor"
      strokeWidth={active ? 2.5 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M7 16V4m0 0L3 8m4-4l4 4M17 8v12m0 0l4-4m-4 4l-4-4" />
    </svg>
  );
}

function ChartIcon({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="w-5 h-5"
      stroke="currentColor"
      strokeWidth={active ? 2.5 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
  );
}

interface NavLink {
  href: string;
  label: string;
  Icon: (props: { active: boolean }) => React.JSX.Element;
}

// Two links either side of the add button. Settings is reached from the
// profile circle on the dashboard.
const LEFT_LINKS: NavLink[] = [
  { href: "/dashboard", label: "Home", Icon: HomeIcon },
  { href: "/reports", label: "Reports", Icon: ChartIcon },
];
const RIGHT_LINKS: NavLink[] = [
  { href: "/transactions", label: "Transactions", Icon: ArrowsIcon },
  { href: "/categories", label: "Categories", Icon: TagIcon },
];

function NavItem({ href, label, Icon }: NavLink) {
  const pathname = usePathname();
  const active = pathname === href || pathname.startsWith(href + "/");
  return (
    <li className="flex-1">
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={`flex h-14 flex-col items-center justify-center gap-1 text-[11px] transition-colors ${
          active ? "font-bold text-app-accent" : "font-medium text-app-muted"
        }`}
      >
        <Icon active={active} />
        {label}
      </Link>
    </li>
  );
}

export default function BottomNav() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-app-line bg-app-surface pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto flex h-[4.5rem] max-w-lg items-center px-2">
        {LEFT_LINKS.map((link) => (
          <NavItem key={link.href} {...link} />
        ))}
        <li className="mx-2 shrink-0">
          <AddExpenseButton />
        </li>
        {RIGHT_LINKS.map((link) => (
          <NavItem key={link.href} {...link} />
        ))}
      </ul>
    </nav>
  );
}
