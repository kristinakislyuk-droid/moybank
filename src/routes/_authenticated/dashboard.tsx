import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { ru } from "date-fns/locale";
import { BarChart3, ChevronLeft, ChevronRight, FileDown, Plus } from "lucide-react";
import { useMemo, useState } from "react";

import { FabSlot } from "@/components/budget/AppNav";
import { ExportDrawer } from "@/components/budget/ExportDrawer";
import { MonthPlan } from "@/components/budget/MonthPlan";
import { CategoryBreakdown, TransactionList } from "@/components/budget/Overview";
import { RecurringForm, RecurringRow } from "@/components/budget/Recurring";
import { EmptyHint, Section } from "@/components/budget/Section";
import { TotalCard, TotalPill } from "@/components/budget/TotalCard";
import { TransactionDrawer } from "@/components/budget/TransactionDrawer";
import { Button } from "@/components/ui/button";
import { useDisplayCurrency } from "@/hooks/use-display-currency";
import { useEditor } from "@/hooks/use-editor";
import { marksQuery, recurringQuery, type RecurringItem } from "@/lib/data";
import {
  byCategory,
  currentMonth,
  formatMoney,
  shiftMonth,
  summarize,
  type Txn,
} from "@/lib/finance";
import { ratesQuery, transactionsQuery } from "@/lib/transactions";

const MONTH_RE = /^\d{4}-\d{2}$/;

export const Route = createFileRoute("/_authenticated/dashboard")({
  validateSearch: (s: Record<string, unknown>): { month?: string | undefined } => ({
    month: typeof s["month"] === "string" && MONTH_RE.test(s["month"]) ? s["month"] : undefined,
  }),
  loaderDeps: ({ search }) => ({ month: search.month ?? currentMonth() }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(transactionsQuery(deps.month)),
  head: () => ({
    meta: [
      { title: "Обзор — Банк" },
      { name: "description", content: "Доходы, расходы и остаток за месяц." },
      { property: "og:title", content: "Обзор — Банк" },
      { property: "og:description", content: "Доходы, расходы и остаток за месяц." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const search = Route.useSearch();
  const month = search.month ?? currentMonth();
  const navigate = useNavigate({ from: "/dashboard" });

  const { data: txns } = useSuspenseQuery(transactionsQuery(month));
  const { data: ratesResult, isLoading: ratesLoading } = useQuery(ratesQuery);

  const [currency, chooseCurrency] = useDisplayCurrency();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<Txn | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const { data: recurring = [] } = useQuery(recurringQuery);
  const { data: marks = [] } = useQuery(marksQuery(month));
  const incomeItems = recurring.filter((r) => r.kind === "income");
  const recurringEditor = useEditor<RecurringItem>();

  const rates = ratesResult?.rates ?? null;
  const summary = useMemo(() => (rates ? summarize(txns, currency, rates) : null), [txns, currency, rates]);
  const categories = useMemo(
    () => (rates ? byCategory(txns, "expense", currency, rates) : []),
    [txns, currency, rates],
  );

  const monthDate = parseISO(`${month}-01`);
  const monthTitle = format(monthDate, "LLLL yyyy", { locale: ru });
  const monthGenitive = format(monthDate, "LLLL", { locale: ru });

  const ratesNote = ratesLoading
    ? "Загружаю курсы Нацбанка…"
    : rates
      ? `Пересчёт по курсу Нацбанка РБ${ratesResult?.date ? ` на ${format(parseISO(ratesResult.date), "d MMMM", { locale: ru })}` : ""}`
      : "Курсы сейчас недоступны — попробуйте обновить страницу позже";

  const openNew = () => {
    setEditing(null);
    setDrawerOpen(true);
  };

  return (
    <main>
      <div className="mt-4 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Предыдущий месяц"
          onClick={() => navigate({ search: { month: shiftMonth(month, -1) } })}
        >
          <ChevronLeft />
        </Button>
        <h1 className="min-w-0 text-center font-display text-lg font-semibold capitalize">{monthTitle}</h1>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Следующий месяц"
          onClick={() => navigate({ search: { month: shiftMonth(month, 1) } })}
        >
          <ChevronRight />
        </Button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-5">
        <TotalCard
          title={`Остаток за ${monthGenitive}`}
          value={summary?.balance ?? null}
          currency={currency}
          onCurrency={chooseCurrency}
          note={ratesNote}
        >
          <div className="grid grid-cols-2 gap-2.5">
            <TotalPill label="Доходы" value={summary ? `+${formatMoney(summary.income, currency)}` : "…"} />
            <TotalPill label="Расходы" value={summary ? `−${formatMoney(summary.expense, currency)}` : "…"} />
          </div>
        </TotalCard>

        <Button variant="outline" className="-mt-2" onClick={() => setExportOpen(true)}>
          <FileDown /> Скачать отчёт
        </Button>
        <Button asChild variant="outline"><Link to="/analytics" search={{ month }}><BarChart3 /> Аналитика</Link></Button>

        <MonthPlan month={month} currency={currency} rates={rates} />

        <Section title="Планируемые доходы" onAdd={recurringEditor.openNew}>
          {incomeItems.length === 0 ? (
            <EmptyHint text="Добавьте регулярные поступления — отмечайте, пришли они или нет." />
          ) : (
            <ul className="overflow-hidden rounded-3xl border bg-card shadow-card">
              {incomeItems.map((it) => (
                <RecurringRow
                  key={it.id}
                  item={it}
                  month={month}
                  monthLabel={monthTitle}
                  mark={marks.find((m) => m.item_id === it.id)}
                  onEdit={() => recurringEditor.openEdit(it)}
                />
              ))}
            </ul>
          )}
          <p className="mt-2 px-1 text-[11px] text-muted-foreground">✓ — выплачено, запишется в доходы. ✕ — не выплачено, запишется в долги «Мне должны».</p>
        </Section>

        {txns.length === 0 ? (
          <section className="rounded-3xl border border-dashed bg-card/60 px-6 py-10 text-center animate-rise">
            <p className="font-display text-lg font-semibold">Пока пусто</p>
            <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">
              Запишите первую трату или зарплату — остаток посчитается сам.
            </p>
            <Button className="mt-5" onClick={openNew}>
              <Plus /> Добавить операцию
            </Button>
          </section>
        ) : (
          <>
            <CategoryBreakdown items={categories} currency={currency} />
            <TransactionList
              txns={txns}
              onEdit={(t) => {
                setEditing(t);
                setDrawerOpen(true);
              }}
            />
          </>
        )}
      </div>

      <FabSlot>
        <Button variant="hero" size="lg" className="h-14 px-8" onClick={openNew}>
          <Plus className="!size-5" /> Добавить
        </Button>
      </FabSlot>

      <ExportDrawer open={exportOpen} onOpenChange={setExportOpen} month={month} currency={currency} rates={rates} />
      <RecurringForm open={recurringEditor.open} onOpenChange={recurringEditor.setOpen} editing={recurringEditor.editing} kind="income" />

      <TransactionDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        editing={editing}
        defaultCurrency={currency}
      />
    </main>
  );
}
