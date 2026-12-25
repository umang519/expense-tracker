import Link from "next/link";

interface Props {
  name?: string;
  email: string;
  avatarUrl?: string;
}

/** Profile circle that opens Settings (which is also where signing out lives). */
export default function AccountLink({ name, email, avatarUrl }: Props) {
  const source = name?.trim() || email;
  const initial = (Array.from(source)[0] ?? "?").toUpperCase();

  return (
    <Link
      href="/settings"
      aria-label="Settings"
      className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-app-hero-control font-semibold text-app-hero-ink"
    >
      {avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- Cloudinary URL, app has no next/image usage
        <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
      ) : (
        initial
      )}
    </Link>
  );
}
