interface BadgeUser {
  role: "user" | "admin";
  isEmailVerified: boolean;
  disabledAt: string | null;
}

const base = "inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium";

export default function UserStatusBadges({ user }: { user: BadgeUser }) {
  return (
    <span className="inline-flex flex-wrap gap-1">
      {user.role === "admin" && <span className={`${base} bg-adm-accent-soft text-adm-accent`}>Admin</span>}
      {user.disabledAt ? (
        <span className={`${base} bg-adm-danger-soft text-adm-danger`}>Disabled</span>
      ) : (
        <span className={`${base} bg-adm-ok-soft text-adm-ok`}>Active</span>
      )}
      {!user.isEmailVerified && <span className={`${base} bg-adm-warn-soft text-adm-warn`}>Unverified</span>}
    </span>
  );
}
