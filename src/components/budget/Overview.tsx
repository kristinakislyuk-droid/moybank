import { format, isToday, isYesterday, parseISO } from "date-fns";
import { ru } from "date-fns/locale";

import { categoryIcon } from "@/lib/categories";
import {
  CURRENCIES,
  formatMoney,
  type CategoryTotal,
  type Currency,
  type Summary,
  type Txn,
} from "@/lib/finance";
import { cn } from "@/lib/utils";

export function BalanceCard({
  summary,
  currency,
  onCurrency,
  monthLabel,
  ratesNote,
}: {
  summary: Summary | null;
  currency: Currency;
  onCurrency: (c: Currency) => void;
  monthLabel: string;
  ratesNote: string;
}) {
  return (
    <section className="rounded-3xl bg-ink-gradient p-5 text-ink-foreground shadow-float animate-rise">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-ink-muted">Остаток за {monthLabel}</p>
        <div className="flex rounded-full bg-ink-foreground/10 p-0.5" role="group" aria-label="Валюта итогов">
          {CURRENCIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onCurrency(c)}
              aria-pressed={c === currency}
              className={cn(
                "h-7 rounded-full px-2.5 text-[11px] font-bold transition-colors",
                c === currency ? "bg-accent text-accent-foreground" : "text-ink-muted",
              )}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {summary ? (
        <>
          <p className="mt-2 break-words font-display text-[2.4rem] font-semibold leading-none">
            {formatMoney(summary.balance, currency)}
          </p>
          <div className="mt-5 grid grid-cols-2 gap-2.5 text-sm">
            <div className="rounded-2xl bg-ink-foreground/10 p-3">
              <p className="text-ink-muted">Доходы</p>
              <p className="mt-0.5 font-semibold">+{formatMoney(summary.income, currency)}</p>
            </div>
            <div className="rounded-2xl bg-ink-foreground/10 p-3">
              <p className="text-ink-muted">Расходы</p>
              <p className="mt-0.5 font-semibold">−{formatMoney(summary.expense, currency)}</p>
            </div>
          </div>
        </>
      ) : (
        <div className="mt-3 h-[104px] animate-pulse rounded-2xl bg-ink-foreground/10" />
      )}
      <p className="mt-4 text-[11px] text-ink-muted">{ratesNote}</p>
    </section>
  );
}

export function CategoryBreakdown({ items, currency }: { items: CategoryTotal[]; currency: Currency }) {
  if (items.length === 0) return null;
  return (
    <section className="rounded-3xl border bg-card p-5 shadow-card animate-rise [animation-delay:80ms]">
      <h2 className="font-display text-base font-semibold">Куда уходят деньги</h2>
      <ul className="mt-4 grid gap-3.5">
        {items.map((c) => {
          const Icon = categoryIcon(c.category);
          return (
            <li key={c.category}>
              <div className="flex items-center gap-3 text-sm">
                <span className="grid size-8 place-items-center rounded-xl bg-expense-soft text-expense">
                  <Icon className="size-4" />
                </span>
                <span className="flex-1 font-medium">{c.category}</span>
                <span className="text-muted-foreground">{Math.round(c.share * 100)}%</span>
                <span className="min-w-[88px] text-right font-semibold">{formatMoney(c.total, currency)}</span>
              </div>
              <div className="ml-11 mt-1.5 h-1.5 rounded-full bg-muted">
                <div className="h-full rounded-full bg-expense" style={{ width: `${Math.max(c.share * 100, 3)}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function dayLabel(iso: string) {
  const d = parseISO(iso);
  if (isToday(d)) return "Сегодня";
  if (isYesterday(d)) return "Вчера";
  return format(d, "d MMMM, EEEE", { locale: ru });
}

export function TransactionList({ txns, onEdit }: { txns: Txn[]; onEdit: (t: Txn) => void }) {
  const groups = new Map<string, Txn[]>();
  for (const t of txns) groups.set(t.occurred_on, [...(groups.get(t.occurred_on) ?? []), t]);

  return (
    <section className="animate-rise [animation-delay:140ms]">
      <h2 className="px-1 font-display text-base font-semibold">Операции</h2>
      <div className="mt-3 grid gap-4">
        {[...groups.entries()].map(([day, items]) => (
          <div key={day}>
            <p className="px-1 pb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {dayLabel(day)}
            </p>
            <ul className="overflow-hidden rounded-3xl border bg-card shadow-card">
              {items.map((t) => {
                const Icon = categoryIcon(t.category);
                const income = t.kind === "income";
                return (
                  <li key={t.id} className="border-b last:border-b-0">
                    <button
                      type="button"
                      onClick={() => onEdit(t)}
                      className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60"
                    >
                      <span
                        className={cn(
                          "grid size-10 shrink-0 place-items-center rounded-2xl",
                          income ? "bg-income-soft text-income" : "bg-expense-soft text-expense",
                        )}
                      >
                        <Icon className="size-[18px]" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{t.category}</span>
                        {t.note && <span className="block truncate text-sm text-muted-foreground">{t.note}</span>}
                      </span>
                      <span className={cn("font-semibold", income ? "text-income" : "text-foreground")}>
                        {income ? "+" : "−"}
                        {formatMoney(t.amount, t.currency)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
