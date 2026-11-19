import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { ru } from "date-fns/locale";
import { ChevronLeft, ChevronRight, LogOut, Plus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { BrandMark } from "@/components/budget/BrandMark";
import { BalanceCard, CategoryBreakdown, TransactionList } from "@/components/budget/Overview";
import { TransactionDrawer } from "@/components/budget/TransactionDrawer";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import {
  byCategory,
  currentMonth,
  DEFAULT_CURRENCY,
  isCurrency,
  shiftMonth,
  summarize,
  type Currency,
  type Txn,
} from "@/lib/finance";
import { ratesQuery, transactionsQuery } from "@/lib/transactions";

const MONTH_RE = /^\d{4}-\d{2}$/;
const CURRENCY_KEY = "budget.displayCurrency";

export const Route = createFileRoute("/_authenticated/dashboard")({
  validateSearch: (s: Record<string, unknown>): { month?: string | undefined } => ({
    month: typeof s["month"] === "string" && MONTH_RE.test(s["month"]) ? s["month"] : undefined,
  }),
  loaderDeps: ({ search }) => ({ month: search.month ?? currentMonth() }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(transactionsQuery(deps.month)),
  head: () => ({
    meta: [
      { title: "Мой бюджет" },
      { name: "description", content: "Доходы, расходы и остаток за месяц." },
      { property: "og:title", content: "Мой бюджет" },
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
  const queryClient = useQueryClient();

  const { data: txns } = useSuspenseQuery(transactionsQuery(month));
  const { data: ratesResult, isLoading: ratesLoading } = useQuery(ratesQuery);

  const [currency, setCurrency] = useState<Currency>(DEFAULT_CURRENCY);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<Txn | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(CURRENCY_KEY);
    if (isCurrency(saved)) setCurrency(saved);
  }, []);

  const chooseCurrency = (c: Currency) => {
    setCurrency(c);
    window.localStorage.setItem(CURRENCY_KEY, c);
  };

  const rates = ratesResult?.rates ?? null;
  const summary = useMemo(() => (rates ? summarize(txns, currency, rates) : null), [txns, currency, rates]);
  const categories = useMemo(
    () => (rates ? byCategory(txns, "expense", currency, rates) : []),
    [txns, currency, rates],
  );

  const monthDate = parseISO(`${month}-01`);
  const monthTitle = format(monthDate, "LLLL yyyy", { locale: ru });
  const monthGenitive = format(monthDate, "LLLL", { locale: ru });
  const isCurrent = month === currentMonth();

  const ratesNote = ratesLoading
    ? "Загружаю курсы Нацбанка…"
    : rates
      ? `Пересчёт по курсу Нацбанка РБ${ratesResult?.date ? ` на ${format(parseISO(ratesResult.date), "d MMMM", { locale: ru })}` : ""}`
      : "Курсы сейчас недоступны — попробуйте обновить страницу позже";

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  const openNew = () => {
    setEditing(null);
    setDrawerOpen(true);
  };

  return (
    <main className="mx-auto min-h-screen w-full max-w-xl px-4 pb-32 pt-5">
      <header className="flex items-center justify-between">
        <BrandMark to="/dashboard" />
        <Button variant="ghost" size="icon" aria-label="Выйти" onClick={signOut}>
          <LogOut />
        </Button>
      </header>

      <div className="mt-6 flex items-center justify-between">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Предыдущий месяц"
          onClick={() => navigate({ search: { month: shiftMonth(month, -1) } })}
        >
          <ChevronLeft />
        </Button>
        <h1 className="font-display text-lg font-semibold capitalize">{monthTitle}</h1>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Следующий месяц"
          disabled={isCurrent}
          onClick={() => navigate({ search: { month: shiftMonth(month, 1) } })}
        >
          <ChevronRight />
        </Button>
      </div>

      <div className="mt-4 grid gap-5">
        <BalanceCard
          summary={summary}
          currency={currency}
          onCurrency={chooseCurrency}
          monthLabel={monthGenitive}
          ratesNote={ratesNote}
        />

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

      <div className="pointer-events-none fixed inset-x-0 bottom-0 flex justify-center pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <Button variant="hero" size="lg" className="pointer-events-auto h-14 px-8" onClick={openNew}>
          <Plus className="!size-5" /> Добавить
        </Button>
      </div>

      <TransactionDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        editing={editing}
        defaultCurrency={currency}
      />
    </main>
  );
}
