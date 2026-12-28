interface Props {
  name?: string;
  email: string;
  avatarUrl?: string;
}

/** Profile picture, or the first letter of the name or email. Fills the circle it's placed in. */
export default function Avatar({ name, email, avatarUrl }: Props) {
  if (avatarUrl) {
    // eslint-disable-next-line @next/next/no-img-element -- Cloudinary URL, app has no next/image usage
    return <img src={avatarUrl} alt="" className="h-full w-full object-cover" />;
  }
  const source = name?.trim() || email;
  return <>{(Array.from(source)[0] ?? "?").toUpperCase()}</>;
}
