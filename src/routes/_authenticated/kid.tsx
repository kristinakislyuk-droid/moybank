import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { ru } from "date-fns/locale";
import { ArrowRightLeft, ChevronLeft, ChevronRight, DollarSign, Plus, ShoppingBag } from "lucide-react";
import { useMemo, useState } from "react";

import { FabSlot } from "@/components/budget/AppNav";
import { RecurringForm, RecurringRow } from "@/components/budget/Recurring";
import { EmptyHint, Section } from "@/components/budget/Section";
import { TotalCard, TotalPill } from "@/components/budget/TotalCard";
import { KidConvertForm, KidEntryForm } from "@/components/budget/forms/KidForms";
import { KidExpenseForm } from "@/components/budget/forms/KidExpenseForm";
import { Button } from "@/components/ui/button";
import { useDisplayCurrency } from "@/hooks/use-display-currency";
import { useEditor } from "@/hooks/use-editor";
import { useRates } from "@/hooks/use-rates";
import { kidQuery, marksQuery, recurringQuery, type KidCapitalEntry, type RecurringItem } from "@/lib/data";
import { currentMonth, formatMoney, kidCapital, shiftMonth, totalIn } from "@/lib/finance";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/kid")({
  loader: ({ context }) =>
    Promise.all([context.queryClient.ensureQueryData(kidQuery), context.queryClient.ensureQueryData(recurringQuery)]),
  head: () => ({
    meta: [
      { title: "Капитал Мишки — Банк" },
      { name: "description", content: "Учёт капитала ребёнка: ежемесячные поступления и перевод в доллары." },
      { property: "og:title", content: "Капитал Мишки — Банк" },
      { property: "og:description", content: "Учёт капитала ребёнка: ежемесячные поступления и перевод в доллары." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: KidPage,
});

function KidPage() {
  const { data: entries } = useSuspenseQuery(kidQuery);
  const { data: recurring } = useSuspenseQuery(recurringQuery);
  const [month, setMonth] = useState(currentMonth());
  const { data: marks = [] } = useQuery(marksQuery(month));
  const { rates, note } = useRates();
  const [currency, chooseCurrency] = useDisplayCurrency();
  const entryEditor = useEditor<KidCapitalEntry>();
  const itemEditor = useEditor<RecurringItem>();
  const [converting, setConverting] = useState<KidCapitalEntry | null>(null);
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [expenseEditing, setExpenseEditing] = useState<KidCapitalEntry | null>(null);

  const items = recurring.filter((r) => r.kind === "kid");
  const cap = useMemo(() => kidCapital(entries), [entries]);
  const total = useMemo(
    () => (rates ? totalIn([...cap.notConverted, { amount: cap.usd, currency: "USD" as const }], currency, rates) : null),
    [rates, cap, currency],
  );
  const monthTitle = format(parseISO(`${month}-01`), "LLLL yyyy", { locale: ru });
  const notConvertedText = cap.notConverted.length ? cap.notConverted.map((x) => formatMoney(x.amount, x.currency)).join(" + ") : formatMoney(0, "BYN");

  return (
    <main className="mt-5 grid grid-cols-1 gap-6">
      <TotalCard title="Капитал Мишки" value={total} currency={currency} onCurrency={chooseCurrency} note={note}>
        <div className="grid grid-cols-2 gap-2.5">
          <TotalPill label="Ещё не в долларах" value={notConvertedText} />
          <TotalPill label="В долларах" value={formatMoney(cap.usd, "USD")} />
        </div>
      </TotalCard>
      <Button variant="outline" onClick={() => { setExpenseEditing(null); setExpenseOpen(true); }}><ShoppingBag /> Записать расход Мишки</Button>

      <Section title="Ежемесячно" onAdd={itemEditor.openNew}>
        <div className="mb-2 flex items-center justify-between rounded-full bg-secondary p-1">
          <Button variant="ghost" size="icon" className="size-8" aria-label="Предыдущий месяц" onClick={() => setMonth(shiftMonth(month, -1))}>
            <ChevronLeft />
          </Button>
          <span className="text-sm font-semibold capitalize">{monthTitle}</span>
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label="Следующий месяц"
            disabled={month === currentMonth()}
            onClick={() => setMonth(shiftMonth(month, 1))}
          >
            <ChevronRight />
          </Button>
        </div>
        {items.length === 0 ? (
          <EmptyHint text="Добавьте сумму, которая приходит Мишке каждый месяц." />
        ) : (
          <ul className="overflow-hidden rounded-3xl border bg-card shadow-card">
            {items.map((it) => (
              <RecurringRow
                key={it.id}
                item={it}
                month={month}
                monthLabel={monthTitle}
                mark={marks.find((m) => m.item_id === it.id)}
                onEdit={() => itemEditor.openEdit(it)}
              />
            ))}
          </ul>
        )}
        <p className="mt-2 px-1 text-[11px] text-muted-foreground">Поставьте галочку, когда деньги пришли, — сумма сразу добавится в капитал.</p>
      </Section>

      <Section title="История">
        {entries.length === 0 ? (
          <EmptyHint text="Здесь появятся все поступления. Каждое можно отметить как переведённое в доллары." />
        ) : (
          <ul className="overflow-hidden rounded-3xl border bg-card shadow-card">
            {entries.map((e) => {
              const converted = e.usd_amount != null;
              return (
                <li key={e.id} className="flex items-center gap-3 border-b px-4 py-3 last:border-b-0">
                  <button type="button" onClick={() => { if (e.amount < 0) { setExpenseEditing(e); setExpenseOpen(true); } else entryEditor.openEdit(e); }} className="min-w-0 flex-1 text-left">
                    <span className={cn("block font-semibold", converted && "text-muted-foreground")}>{formatMoney(e.amount, e.currency)}</span>
                    {e.amount < 0 && <span className="block text-xs text-expense">Расход · {e.category}</span>}
                    <span className="block min-w-0 whitespace-normal [overflow-wrap:anywhere] text-xs text-muted-foreground">
                      {format(parseISO(e.occurred_on), "d MMMM yyyy", { locale: ru })}
                      {e.note ? ` · ${e.note}` : ""}
                    </span>
                  </button>
                  {e.amount < 0 ? null : converted ? (
                    <button
                      type="button"
                      onClick={() => setConverting(e)}
                      className="inline-flex items-center gap-1 rounded-full bg-income-soft px-2.5 py-1 text-xs font-semibold text-income"
                    >
                      <DollarSign className="size-3.5" />
                      {formatMoney(e.usd_amount ?? 0, "USD")}
                    </button>
                  ) : (
                    <Button size="sm" variant="secondary" onClick={() => setConverting(e)}>
                      <ArrowRightLeft /> В $
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <FabSlot>
        <Button variant="hero" size="lg" className="h-14 px-8" onClick={entryEditor.openNew}>
          <Plus className="!size-5" /> Пополнить
        </Button>
      </FabSlot>

      <KidEntryForm open={entryEditor.open} onOpenChange={entryEditor.setOpen} editing={entryEditor.editing} />
      <KidExpenseForm open={expenseOpen} onOpenChange={setExpenseOpen} editing={expenseEditing} entries={entries} />
      <KidConvertForm entry={converting} onOpenChange={(o) => !o && setConverting(null)} rates={rates} />
      <RecurringForm open={itemEditor.open} onOpenChange={itemEditor.setOpen} editing={itemEditor.editing} kind="kid" />
    </main>
  );
}
