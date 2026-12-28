import Avatar from "@/components/Avatar";
import HeroBackLink from "@/components/HeroBackLink";
import HeroHeader from "@/components/HeroHeader";
import type { SettingsUser } from "./types";

export default function SettingsHero({ user, onEdit }: { user: SettingsUser; onEdit: () => void }) {
  return (
    <HeroHeader>
      <div className="flex min-h-11 items-center">
        <HeroBackLink href="/dashboard" label="Back to home" />
        <h1 className="flex-1 text-base font-semibold">Settings</h1>
        <button
          type="button"
          onClick={onEdit}
          aria-label="Edit profile"
          className="h-11 rounded-2xl bg-app-hero-control px-4 text-sm font-semibold"
        >
          Edit
        </button>
      </div>
      <div className="mt-4 flex items-center gap-4 pb-1">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-app-hero-control text-2xl font-semibold">
          <Avatar name={user.name} email={user.email} avatarUrl={user.avatarUrl} />
        </div>
        <div className="min-w-0">
          <p data-testid="profile-name" className="truncate text-xl font-semibold tracking-[-0.01em]">
            {user.name || "Add your name"}
          </p>
          <p className="truncate text-[15px] text-app-hero-muted">{user.email}</p>
        </div>
      </div>
    </HeroHeader>
  );
}
