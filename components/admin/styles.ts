// Shared Tailwind class strings for the admin console. Colours come from the
// --adm-* tokens in app/globals.css, so none of these need `dark:` variants.

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-adm-accent";

const buttonBase = `inline-flex min-h-10 items-center justify-center gap-2 rounded-md border px-3.5 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`;

export const adm = {
  focusRing,
  /** A bordered surface. Reserved for interactive or risky areas, not for every block. */
  panel: "rounded-lg border border-adm-line bg-adm-surface",
  pageTitle: "text-2xl font-semibold tracking-tight text-adm-ink",
  sectionTitle: "text-sm font-semibold text-adm-ink",
  mutedText: "text-sm text-adm-muted",
  link: `font-medium text-adm-accent hover:underline ${focusRing}`,
  button: `${buttonBase} border-adm-line-strong bg-adm-surface text-adm-ink hover:bg-adm-sunken`,
  buttonPrimary: `${buttonBase} border-transparent bg-adm-accent-fill text-white hover:bg-adm-accent-fill/90`,
  buttonDanger: `${buttonBase} border-transparent bg-adm-danger-fill text-white hover:bg-adm-danger-fill/90`,
  buttonDangerQuiet: `${buttonBase} border-adm-danger/30 bg-transparent text-adm-danger hover:bg-adm-danger-soft`,
  input: `block min-h-10 rounded-md border border-adm-line-strong bg-adm-surface px-3 py-2 text-sm text-adm-ink placeholder:text-adm-muted ${focusRing}`,
} as const;
