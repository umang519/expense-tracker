import type { ReactNode } from "react";
import CategoryBar from "@/components/CategoryBar";
import { sampleRecap } from "./sampleMonth";

const RECENT = [
  { amount: "₹40", note: "Chai" },
  { amount: "₹220", note: "Lunch" },
  { amount: "₹60", note: "Metro" },
];

const RECURRING = [
  { name: "House rent", detail: "Monthly · next 1 Jul", amount: "₹18,000", color: "#8B5CF6" },
  { name: "Index fund SIP", detail: "Monthly · next 5 Jul", amount: "₹5,000", color: "#10B981" },
];

function Feature({ title, body, children }: { title: string; body: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-balance text-2xl font-semibold leading-tight tracking-[-0.02em] text-app-ink">{title}</h2>
      <p className="mt-2 text-pretty text-[15px] leading-relaxed text-app-muted">{body}</p>
      {/* Pictures of the app, not controls; the text above already says what they show. */}
      <div aria-hidden="true" className="mt-5">{children}</div>
    </section>
  );
}

export default function FeatureExamples() {
  return (
    <div className="space-y-14 lg:grid lg:grid-cols-3 lg:gap-12 lg:space-y-0">
      <Feature
        title="Add an expense in seconds"
        body="Type the amount, tap a category, done. Bought the same thing again? Pick it from your recent ones."
      >
        <div className="flex flex-wrap gap-2">
          {RECENT.map(({ amount, note }) => (
            <span key={note} className="flex h-11 items-center gap-1.5 rounded-2xl border border-app-line px-3.5 text-sm text-app-ink">
              <span className="font-semibold">{amount}</span>
              <span className="text-app-muted">{note}</span>
            </span>
          ))}
        </div>
      </Feature>

      <Feature
        title="Rent and SIPs log themselves"
        body="Set the amount and the date once. Outlay adds each one when it's due, so the month is never missing the big ones."
      >
        <ul className="space-y-4">
          {RECURRING.map(({ name, detail, amount, color }) => (
            <li key={name} className="flex items-center gap-3">
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: color }} />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-app-ink">{name}</span>
                <span className="block text-[13px] text-app-muted">{detail}</span>
              </span>
              <span className="text-[15px] font-semibold tabular-nums text-app-ink">{amount}</span>
            </li>
          ))}
        </ul>
      </Feature>

      <Feature
        title="Share your month, not your money"
        body="Turn any month into a picture for your friends. Amounts stay off it unless you switch them on."
      >
        <RecapPicture />
      </Feature>
    </div>
  );
}

function RecapPicture() {
  if (!sampleRecap) return null;
  const { shares, noSpendDays } = sampleRecap;
  return (
    <div className="rounded-[28px] bg-app-hero p-6 text-app-hero-ink">
      <p className="mb-5 text-balance text-xl font-semibold leading-snug tracking-[-0.01em]">
        {`${shares[0].percent} of my spending went on ${shares[0].name}`}
      </p>
      <CategoryBar categories={shares.map(({ name, color, total }) => ({ categoryId: name, color, total }))} />
      <p className="mt-4 text-[13px] text-app-hero-muted">{noSpendDays} no-spend days</p>
    </div>
  );
}
