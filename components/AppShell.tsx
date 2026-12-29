import type { ReactNode } from "react";
import { manropeVariables } from "@/app/fonts/manrope";

/** Supplies the font and the `app-*` colours. Everything outside the admin console sits in one. */
export default function AppShell({ children }: { children: ReactNode }) {
  return <div className={`app-shell font-app ${manropeVariables}`}>{children}</div>;
}
