import { Manrope } from "next/font/google";
import type { ReactNode } from "react";

// latin-ext carries the ₹ glyph, which is on every screen.
const manrope = Manrope({ subsets: ["latin", "latin-ext"], variable: "--font-manrope" });

/** Supplies the font and the `app-*` colours. Everything outside the admin console sits in one. */
export default function AppShell({ children }: { children: ReactNode }) {
  return <div className={`app-shell font-app ${manrope.variable}`}>{children}</div>;
}
