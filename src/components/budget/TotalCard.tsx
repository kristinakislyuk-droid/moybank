import type { ReactNode } from "react";
import { CURRENCIES, formatMoney, type Currency } from "@/lib/finance";
import { cn } from "@/lib/utils";

interface Props {
  title: string;
  value: number | null;
  currency: Currency;
  onCurrency: (c: Currency) => void;
  note?: string;
  missingLabel?: string;
  children?: ReactNode;
}

/** Dark headline card with the converted total and a currency switcher. */
export function TotalCard({ title, value, currency, onCurrency, note, missingLabel, children }: Props) {
  return (
    <section className="rounded-3xl bg-ink-gradient p-5 text-ink-foreground shadow-float animate-rise">
      <p className="text-sm text-ink-muted">{title}</p>
      {value != null ? (
        <p className="mt-1.5 font-display text-[2.2rem] font-semibold leading-tight">
          {formatMoney(value, currency).replace(/\u00a0/g, " ")}
        </p>
      ) : missingLabel ? (
        <p className="mt-2 font-display text-xl font-semibold">{missingLabel}</p>
      ) : (
        <div className="mt-2 h-9 w-2/3 animate-pulse rounded-xl bg-ink-foreground/10" />
      )}
      <div className="mt-4 flex rounded-full bg-ink-foreground/10 p-0.5" role="group" aria-label="Валюта итогов">
        {CURRENCIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onCurrency(c)}
            aria-pressed={c === currency}
            className={cn(
              "h-7 flex-1 rounded-full text-[11px] font-bold transition-colors",
              c === currency ? "bg-accent text-accent-foreground" : "text-ink-muted",
            )}
          >
            {c}
          </button>
        ))}
      </div>
      {children && <div className="mt-3 [&>.grid]:summary-grid">{children}</div>}
      {note && <p className="mt-3 text-[11px] text-ink-muted">{note}</p>}
    </section>
  );
}

export function TotalPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-2xl bg-ink-foreground/10 p-3">
      <p className="min-w-0 whitespace-normal text-xs text-ink-muted">{label}</p>
      <p className="mt-0.5 min-w-0 whitespace-normal text-sm font-semibold">{value.replace(/\u00a0/g, " ")}</p>
    </div>
  );
}
