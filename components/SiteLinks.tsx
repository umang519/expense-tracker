import { SITE_LINKS } from "@/lib/siteLinks";

export default function SiteLinks() {
  return (
    <div className="flex flex-wrap gap-x-5">
      {SITE_LINKS.map(({ href, label }) => (
        <a
          key={href}
          href={href}
          {...(href.startsWith("http") && { target: "_blank", rel: "noopener noreferrer" })}
          className="inline-flex min-h-11 items-center text-sm font-semibold text-app-accent"
        >
          {label}
        </a>
      ))}
    </div>
  );
}
