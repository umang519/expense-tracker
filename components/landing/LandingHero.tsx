import Link from "next/link";
import MonthCurve from "@/components/month/MonthCurve";
import { formatAmount } from "@/lib/format";
import { describePace } from "@/lib/monthPace";
import type { InstallPlatform } from "@/lib/installPlatform";
import InstallButton from "./InstallButton";
import { samplePace } from "./sampleMonth";

const CURRENCY = "INR";

export default function LandingHero({ installPlatform }: { installPlatform: InstallPlatform }) {
  const total = formatAmount(samplePace.total, CURRENCY);
  const sentence = describePace(samplePace, CURRENCY);

  return (
    <header className="rounded-b-[28px] bg-app-hero text-app-hero-ink">
      <div className="mx-auto max-w-lg px-6 pb-8 pt-4 lg:max-w-5xl lg:pb-16">
        <div className="flex min-h-11 items-center justify-between">
          <p className="text-base font-semibold">Outlay</p>
          <Link href="/login" className="flex h-11 items-center rounded-2xl bg-app-hero-control px-4 text-sm font-semibold">
            Sign in
          </Link>
        </div>

        <div className="lg:mt-10 lg:grid lg:grid-cols-2 lg:items-center lg:gap-16">
          <div>
            <h1 className="mt-8 text-balance text-[2.5rem] font-semibold leading-[1.1] tracking-[-0.03em] lg:mt-0 lg:text-6xl">
              Know what you can spend today
            </h1>
            <p className="mt-3 text-pretty text-[17px] leading-snug text-app-hero-muted lg:mt-5 lg:text-xl">
              Add expenses in seconds. Outlay shows how your month is going and what&apos;s left for each day.
            </p>
            <Link
              href="/register"
              className="mt-6 flex h-[3.25rem] items-center justify-center rounded-2xl bg-app-hero-ink text-[15px] font-semibold text-app-hero lg:w-64"
            >
              Create a free account
            </Link>
            <InstallButton serverPlatform={installPlatform} />
          </div>

          <figure className="mt-10 lg:mt-0">
            <figcaption className="text-[13px] text-app-hero-muted">An example month</figcaption>
            <p className="mt-1 text-[2.75rem] font-semibold leading-[1.2] tracking-[-0.03em] tabular-nums">{total}</p>
            <p className="mb-5 mt-0.5 text-[15px] leading-snug text-app-hero-muted">{sentence}</p>
            <MonthCurve pace={samplePace} label={`Example of spending by day: ${total} ${sentence}`} />
          </figure>
        </div>
      </div>
    </header>
  );
}
