import { CURRENCIES, CURRENCY_LABELS, type Currency } from "@/lib/finance";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface Props {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  currency: Currency;
  onCurrency?: (c: Currency) => void;
  placeholder?: string;
  size?: "lg" | "md";
}

export function AmountField({ id, label, value, onChange, currency, onCurrency, placeholder, size = "lg" }: Props) {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-2 rounded-2xl border bg-card px-4 shadow-card">
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          placeholder={placeholder ?? (currency === "BTC" ? "0,001" : "0,00")}
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^\d.,\s]/g, ""))}
          className={cn(
            "w-full min-w-0 flex-1 bg-transparent font-display font-semibold outline-none placeholder:text-muted-foreground/50",
            size === "lg" ? "h-16 text-3xl" : "h-12 text-xl",
          )}
        />
        <span className={cn("font-display text-muted-foreground", size === "lg" ? "text-xl" : "text-base")}>
          {CURRENCY_LABELS[currency].symbol}
        </span>
      </div>
      {onCurrency && <CurrencyChips value={currency} onChange={onCurrency} />}
    </div>
  );
}

export function CurrencyChips({ value, onChange }: { value: Currency; onChange: (c: Currency) => void }) {
  return (
    <div className="flex gap-1.5" role="group" aria-label="Валюта">
      {CURRENCIES.map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => onChange(c)}
          aria-pressed={value === c}
          className={cn(
            "h-9 min-w-0 flex-1 rounded-full border text-[13px] font-semibold transition-colors",
            value === c ? "border-primary bg-primary text-primary-foreground" : "bg-card text-foreground",
          )}
        >
          {c}
        </button>
      ))}
    </div>
  );
}
