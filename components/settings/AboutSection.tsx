import { Section } from "./SettingsRows";

const REPO_URL = "https://github.com/umang519/expense-tracker";

const LINKS = [
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: REPO_URL, label: "Source code" },
  { href: `${REPO_URL}/issues`, label: "Get help" },
];

export default function AboutSection({ appVersion }: { appVersion: string }) {
  return (
    <Section title="About">
      <p className="mt-2 text-sm text-app-muted">
        {`Outlay ${appVersion} is free and open source. Other users can't see your data.`}
      </p>
      <div className="flex flex-wrap gap-x-5">
        {LINKS.map(({ href, label }) => (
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
    </Section>
  );
}
