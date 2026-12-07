import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { ru } from "date-fns/locale";
import { ArrowRightLeft, ChevronLeft, ChevronRight, DollarSign, Plus, ShoppingBag, HandCoins } from "lucide-react";
import { useMemo, useState } from "react";

import { FabSlot } from "@/components/budget/AppNav";
import { RecurringForm, RecurringRow } from "@/components/budget/Recurring";
import { EmptyHint, Section } from "@/components/budget/Section";
import { TotalCard, TotalPill } from "@/components/budget/TotalCard";
import { KidConvertForm, KidEntryForm } from "@/components/budget/forms/KidForms";
import { KidExpenseForm } from "@/components/budget/forms/KidExpenseForm";
import { KidLoanForm } from "@/components/budget/forms/KidLoanForm";
import { TransferDrawer } from "@/components/budget/TransferDrawer";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useDisplayCurrency } from "@/hooks/use-display-currency";
import { useEditor } from "@/hooks/use-editor";
import { useRates } from "@/hooks/use-rates";
import { kidQuery, kidLoansQuery, marksQuery, recurringQuery, type KidCapitalEntry, type KidLoan, type RecurringItem } from "@/lib/data";
import { currentMonth, formatMoney, kidDisplayBuckets, kidExpenseHistory, kidOperationMonths, kidLoanTotal, kidTotalCapital, shiftMonth } from "@/lib/finance";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/kid")({
  loader: ({ context }) =>
    Promise.all([context.queryClient.ensureQueryData(kidQuery), context.queryClient.ensureQueryData(kidLoansQuery), context.queryClient.ensureQueryData(recurringQuery)]),
  head: () => ({
    meta: [
      { title: "Капитал Мишки — Банк" },
      { name: "description", content: "Капитал Мишки: поступления, расходы по месяцам, выдача денег в долг и возвраты." },
      { property: "og:title", content: "Капитал Мишки — Банк" },
      { property: "og:description", content: "Капитал Мишки: поступления, расходы по месяцам, выдача денег в долг и возвраты." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: KidPage,
});

function KidPage() {
  const { data: entries } = useSuspenseQuery(kidQuery);
  const { data: loans } = useSuspenseQuery(kidLoansQuery);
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
  const [loanOpen, setLoanOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [returningLoan, setReturningLoan] = useState<KidLoan | null>(null);

  const items = recurring.filter((r) => r.kind === "kid");
  const cap = useMemo(() => kidDisplayBuckets(entries), [entries]);
  const expenseHistory = useMemo(() => kidExpenseHistory(entries), [entries]);
  const operationMonths = useMemo(() => kidOperationMonths(entries), [entries]);
  const total = useMemo(
    () => (rates ? kidTotalCapital(entries, loans, currency, rates) : null),
    [rates, entries, loans, currency],
  );
  const monthTitle = format(parseISO(`${month}-01`), "LLLL yyyy", { locale: ru });
  const notConvertedText = cap.notConverted.length ? cap.notConverted.map((x) => formatMoney(x.amount, x.currency)).join(" + ") : formatMoney(0, "BYN");

  return (
    <main className="mt-5 grid grid-cols-1 gap-6">
      <TotalCard title="Капитал Мишки" value={total} currency={currency} onCurrency={chooseCurrency} note={note}>
        <div className="grid grid-cols-2 gap-2.5">
          <TotalPill label="Ещё не в долларах" value={notConvertedText} />
          <TotalPill label="В долларах" value={formatMoney(cap.usd, "USD")} />
          <TotalPill label="Дал в долг" value={rates ? formatMoney(kidLoanTotal(loans, currency, rates), currency) : "…"} />
        </div>
      </TotalCard>
      <Button variant="outline" onClick={() => { setExpenseEditing(null); setExpenseOpen(true); }}><ShoppingBag /> Записать расход Мишки</Button>
      <Button variant="outline" onClick={() => { setReturningLoan(null); setLoanOpen(true); }}><HandCoins /> Дать в долг из капитала</Button>
      <Button variant="outline" onClick={() => setTransferOpen(true)}><ArrowRightLeft /> Перевести на мой счёт</Button>
      <TransferDrawer open={transferOpen} onOpenChange={setTransferOpen} initialSource="kid" />

      {loans.length > 0 && <Section title="Должны Мишке">
        <ul className="overflow-hidden rounded-3xl border bg-card shadow-card">
          {loans.map((loan) => <li key={loan.id} className="grid gap-2 border-b px-4 py-3 last:border-b-0">
            <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
              <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">{loan.person}</span>
              <span className="font-semibold">{formatMoney(loan.amount, loan.currency)}</span>
            </div>
            <p className="text-xs text-muted-foreground">Выдано {format(parseISO(loan.issued_on), "d MMMM yyyy", { locale: ru })}{loan.due_date ? ` · Вернуть до ${format(parseISO(loan.due_date), "d MMMM yyyy", { locale: ru })}` : ""}</p>
            {loan.note && <p className="text-xs text-muted-foreground">{loan.note}</p>}
            {loan.returned_on ? <p className="text-xs font-semibold text-income">Возвращено {format(parseISO(loan.returned_on), "d MMMM yyyy", { locale: ru })}</p> :
              <Button size="sm" variant="secondary" onClick={() => { setReturningLoan(loan); setLoanOpen(true); }}><HandCoins /> Записать возврат</Button>}
          </li>)}
        </ul>
      </Section>}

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

      <Section title="Расходы по месяцам">
        {expenseHistory.length === 0 ? <p className="py-3 text-sm text-muted-foreground">Расходов пока нет</p> :
          <Accordion type="multiple" defaultValue={expenseHistory[0] ? [expenseHistory[0].month] : []} className="min-w-0 border-t">
            {expenseHistory.map((group) => <AccordionItem key={group.month} value={group.month}>
              <AccordionTrigger className="min-w-0 gap-3" aria-label={`Расходы за ${format(parseISO(`${group.month}-01`), "LLLL yyyy", { locale: ru })}`}>
                <span className="grid min-w-0 gap-1"><span className="capitalize">{format(parseISO(`${group.month}-01`), "LLLL yyyy", { locale: ru })}</span><span className="text-xs font-normal text-muted-foreground">Покупок: {group.entries.length} · {group.totals.map((total) => formatMoney(total.amount, total.currency)).join(" + ")}</span></span>
              </AccordionTrigger>
              <AccordionContent><ul className="divide-y">{group.entries.map((entry) => <li key={entry.id}>
                <Button variant="ghost" className="grid h-auto w-full min-w-0 grid-cols-[minmax(0,1fr)] justify-start gap-1 rounded-none px-1 py-3 text-left" onClick={() => { setExpenseEditing(entry); setExpenseOpen(true); }}>
                  <span className="flex min-w-0 flex-wrap justify-between gap-2"><span>{entry.category ?? "Другое"}</span><span className="text-expense">{formatMoney(-entry.amount, entry.currency)}</span></span>
                  <span className="text-xs font-normal text-muted-foreground">{format(parseISO(entry.occurred_on), "d MMMM yyyy", { locale: ru })}{entry.note ? ` · ${entry.note}` : ""}</span>
                </Button>
              </li>)}</ul></AccordionContent>
            </AccordionItem>)}
          </Accordion>}
      </Section>

      <Section title="Все операции">
        {entries.length === 0 ? (
          <EmptyHint text="Здесь появятся все поступления. Каждое можно отметить как переведённое в доллары." />
        ) : (
          <Accordion type="multiple" defaultValue={operationMonths[0] ? [operationMonths[0].month] : []} className="min-w-0 border-t">
            {operationMonths.map((group) => <AccordionItem key={group.month} value={group.month}>
              <AccordionTrigger className="min-w-0 gap-3" aria-label={`Все операции за ${format(parseISO(`${group.month}-01`), "LLLL yyyy", { locale: ru })}`}><span className="grid min-w-0 gap-1"><span className="capitalize">{format(parseISO(`${group.month}-01`), "LLLL yyyy", { locale: ru })}</span><span className="text-xs font-normal text-muted-foreground">Операций: {group.entries.length}</span></span></AccordionTrigger>
              <AccordionContent><ul className="divide-y">
            {group.entries.map((e) => {
              const converted = e.usd_amount != null;
              return (
                <li key={e.id} className="flex items-center gap-3 border-b px-4 py-3 last:border-b-0">
                  <button type="button" disabled={e.loan_id != null || e.transfer_holding_id != null || e.external_transfer} onClick={() => { if (e.amount < 0) { setExpenseEditing(e); setExpenseOpen(true); } else entryEditor.openEdit(e); }} className="min-w-0 flex-1 text-left">
                    <span className={cn("block font-semibold", converted && "text-muted-foreground")}>{formatMoney(e.amount, e.currency)}</span>
                    {e.transfer_holding_id || e.external_transfer ? <span className="block text-xs text-muted-foreground">Перевод в другой раздел</span> : e.loan_id ? <span className={cn("block text-xs", e.amount < 0 ? "text-expense" : "text-income")}>{e.amount < 0 ? "Выдача займа" : "Возврат займа"}</span> : e.amount < 0 && <span className="block text-xs text-expense">Расход · {e.category}</span>}
                    <span className="block min-w-0 whitespace-normal [overflow-wrap:anywhere] text-xs text-muted-foreground">
                      {format(parseISO(e.occurred_on), "d MMMM yyyy", { locale: ru })}
                      {e.note ? ` · ${e.note}` : ""}
                    </span>
                  </button>
                  {e.amount < 0 || e.loan_id ? null : converted ? (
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
              </ul></AccordionContent>
            </AccordionItem>)}
          </Accordion>
        )}
      </Section>

      <FabSlot>
        <Button variant="hero" size="lg" className="h-14 px-8" onClick={entryEditor.openNew}>
          <Plus className="!size-5" /> Пополнить
        </Button>
      </FabSlot>

      <KidEntryForm open={entryEditor.open} onOpenChange={entryEditor.setOpen} editing={entryEditor.editing} />
      <KidExpenseForm open={expenseOpen} onOpenChange={setExpenseOpen} editing={expenseEditing} entries={entries} />
      <KidLoanForm open={loanOpen} onOpenChange={setLoanOpen} entries={entries} returning={returningLoan} />
      <KidConvertForm entry={converting} onOpenChange={(o) => !o && setConverting(null)} rates={rates} />
      <RecurringForm open={itemEditor.open} onOpenChange={itemEditor.setOpen} editing={itemEditor.editing} kind="kid" />
    </main>
  );
}
