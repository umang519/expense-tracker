const SIZE_CLASSES = {
  md: "h-9 w-9 text-sm",
  lg: "h-14 w-14 text-xl",
} as const;

interface Props {
  name: string | null;
  email: string;
  size?: keyof typeof SIZE_CLASSES;
}

/** Decorative initial; the name and email are always printed beside it. */
export default function UserAvatar({ name, email, size = "md" }: Props) {
  const source = name?.trim() || email;
  const initial = (Array.from(source)[0] ?? "?").toUpperCase();
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full bg-adm-accent-soft font-semibold text-adm-accent ${SIZE_CLASSES[size]}`}
    >
      {initial}
    </span>
  );
}
