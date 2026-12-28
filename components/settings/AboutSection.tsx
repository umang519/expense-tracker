import SiteLinks from "@/components/SiteLinks";
import { Section } from "./SettingsRows";

export default function AboutSection({ appVersion }: { appVersion: string }) {
  return (
    <Section title="About">
      <p className="mt-2 text-sm text-app-muted">
        {`Outlay ${appVersion} is free and open source. Other users can't see your data.`}
      </p>
      <SiteLinks />
    </Section>
  );
}
