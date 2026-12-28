"use client";

import BottomSheet from "@/components/BottomSheet";
import { FORM_ERROR } from "@/components/fieldStyles";
import { CURRENCIES } from "@/lib/currencies";
import { useUpdateProfile } from "./useAccount";

export default function CurrencySheet({ current, onClose }: { current: string; onClose: () => void }) {
  const save = useUpdateProfile(onClose);
  // Shows the tapped one as chosen while it saves.
  const selected = (save.isPending && save.variables.currency) || current;

  return (
    <BottomSheet title="Currency" onClose={onClose}>
      <p className="pt-1 text-[15px] text-app-muted">This changes the symbol only. Amounts aren&apos;t converted.</p>
      {save.error && <p role="alert" className={`mt-3 ${FORM_ERROR}`}>{save.error.message}</p>}
      <div role="group" aria-label="Currency" className="mt-3 space-y-1">
        {CURRENCIES.map(({ code, symbol, name }) => (
          <button
            key={code}
            type="button"
            aria-pressed={code === selected}
            disabled={save.isPending}
            onClick={() => (code === current ? onClose() : save.mutate({ currency: code }))}
            className={`flex h-12 w-full items-center gap-3 rounded-2xl px-3.5 text-left text-[15px] font-semibold ${
              code === selected ? "bg-app-ink text-app-surface" : "text-app-ink"
            }`}
          >
            <span className="w-10 shrink-0">{symbol}</span>
            {name}
          </button>
        ))}
      </div>
    </BottomSheet>
  );
}
