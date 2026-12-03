import { format, isToday, isYesterday, parseISO } from "date-fns";
import { ru } from "date-fns/locale";

import { useCategories } from "@/hooks/use-categories";
import { formatMoney, type CategoryTotal, type Currency, type Txn } from "@/lib/finance";
import { cn } from "@/lib/utils";

export function CategoryBreakdown({ items, currency }: { items: CategoryTotal[]; currency: Currency }) {
  const { iconFor } = useCategories();
  if (items.length === 0) return null;
  return (
    <section className="rounded-3xl border bg-card p-5 shadow-card animate-rise [animation-delay:80ms]">
      <h2 className="font-display text-base font-semibold">Куда уходят деньги</h2>
      <ul className="mt-4 grid gap-3.5">
        {items.map((c) => {
          const Icon = iconFor(c.category);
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
  const { iconFor } = useCategories();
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
                const Icon = iconFor(t.category);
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
                        {t.note && <span className="block min-w-0 whitespace-normal [overflow-wrap:anywhere] text-sm text-muted-foreground">{t.note}</span>}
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
