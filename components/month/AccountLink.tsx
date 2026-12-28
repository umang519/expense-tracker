import Link from "next/link";
import Avatar from "@/components/Avatar";

interface Props {
  name?: string;
  email: string;
  avatarUrl?: string;
}

/** Profile circle that opens Settings (which is also where signing out lives). */
export default function AccountLink(props: Props) {
  return (
    <Link
      href="/settings"
      aria-label="Settings"
      className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-app-hero-control font-semibold text-app-hero-ink"
    >
      <Avatar {...props} />
    </Link>
  );
}
