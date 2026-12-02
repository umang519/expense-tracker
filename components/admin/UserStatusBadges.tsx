interface BadgeUser {
  role: "user" | "admin";
  isEmailVerified: boolean;
  disabledAt: string | null;
}

const base = "inline-block rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap";

export default function UserStatusBadges({ user }: { user: BadgeUser }) {
  return (
    <span className="inline-flex flex-wrap gap-1">
      {user.role === "admin" && (
        <span className={`${base} bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300`}>Admin</span>
      )}
      {user.disabledAt ? (
        <span className={`${base} bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300`}>Disabled</span>
      ) : (
        <span className={`${base} bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300`}>Active</span>
      )}
      {!user.isEmailVerified && (
        <span className={`${base} bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300`}>Unverified</span>
      )}
    </span>
  );
}
