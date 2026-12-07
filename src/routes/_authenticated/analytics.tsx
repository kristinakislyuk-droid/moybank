import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { ChartSection, ComparisonChart, DonutChart, TimeChart, chartColors } from "@/components/budget/AnalyticsCharts";
import { TotalCard, TotalPill } from "@/components/budget/TotalCard";
import { Button } from "@/components/ui/button";
import { useDisplayCurrency } from "@/hooks/use-display-currency";
import { useRates } from "@/hooks/use-rates";
import { analyticsTransactionsQuery } from "@/lib/analytics";
import { debtsQuery, holdingsQuery, miningQuery, quotesQuery, stocksQuery } from "@/lib/data";
import { projectsQuery, projectEntriesQuery } from "@/lib/projects";
import { byCategory, currentMonth, debtAnalytics, formatMoney, investmentAnalytics, monthlyAnalytics, projectAnalytics, projectSummary, shiftMonth, summarize } from "@/lib/finance";

const cashMetrics = [{ key: "income", name: "Доходы", color: chartColors.income }, { key: "expense", name: "Расходы", color: chartColors.expense }];
const debtMetrics = [{ key: "owed", name: "Я должна", color: chartColors.expense }, { key: "receivable", name: "Мне должны", color: chartColors.debt }];
const investmentMetrics = [{ key: "invested", name: "Вложено", color: chartColors.investment }, { key: "value", name: "Стоимость сейчас", color: chartColors.income }, { key: "owed", name: "Доход к получению", color: chartColors.profit }];
const projectMetrics = [{ key: "invested", name: "Вложено", color: chartColors.investment }, { key: "received", name: "Получено", color: chartColors.income }, { key: "profit", name: "Прибыль / убыток", color: chartColors.profit }];

export const Route = createFileRoute("/_authenticated/analytics")({
  validateSearch: (search: Record<string, unknown>): { month?: string } => typeof search["month"] === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(search["month"]) ? { month: search["month"] } : {},
  loaderDeps: ({ search }) => ({ month: search.month ?? currentMonth() }),
  loader: ({ context, deps }) => Promise.all([
    context.queryClient.ensureQueryData(analyticsTransactionsQuery(deps.month)),
    context.queryClient.ensureQueryData(debtsQuery), context.queryClient.ensureQueryData(holdingsQuery),
    context.queryClient.ensureQueryData(miningQuery), context.queryClient.ensureQueryData(stocksQuery),
    context.queryClient.ensureQueryData(projectsQuery), context.queryClient.ensureQueryData(projectEntriesQuery),
  ]),
  head: () => ({ meta: [
    { title: "Финансовые диаграммы — Банк" }, { name: "description", content: "Диаграммы доходов, расходов, долгов, вложений и проектов, тенденции по месяцам." },
    { property: "og:title", content: "Финансовые диаграммы — Банк" }, { property: "og:description", content: "Диаграммы доходов, расходов, долгов, вложений и проектов, тенденции по месяцам." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: AnalyticsPage,
});

function AnalyticsPage() {
  const { month = currentMonth() } = Route.useSearch();
  const navigate = useNavigate({ from: "/analytics" });
  const { data: txns } = useSuspenseQuery(analyticsTransactionsQuery(month));
  const { data: debts } = useSuspenseQuery(debtsQuery);
  const { data: holdings } = useSuspenseQuery(holdingsQuery);
  const { data: mining } = useSuspenseQuery(miningQuery);
  const { data: stocks } = useSuspenseQuery(stocksQuery);
  const { data: projects } = useSuspenseQuery(projectsQuery);
  const { data: entries } = useSuspenseQuery(projectEntriesQuery);
  const { data: quotes, isError: quotesError } = useQuery({ ...quotesQuery(stocks.map((s) => s.ticker)), enabled: stocks.length > 0 });
  const [currency, chooseCurrency] = useDisplayCurrency();
  const { rates, note } = useRates();
  const current = txns.filter((txn) => txn.occurred_on.startsWith(month));
  const summary = rates ? summarize(current, currency, rates) : null;
  const series = rates ? monthlyAnalytics(txns, month, currency, rates) : [];
  const expenseCategories = rates ? byCategory(current, "expense", currency, rates).map((item) => ({ name: item.category, value: item.total })) : [];
  const incomeCategories = rates ? byCategory(current, "income", currency, rates).map((item) => ({ name: item.category, value: item.total })) : [];
  const debtData = rates ? debtAnalytics(debts, month, currency, rates) : null;
  const prices = Object.fromEntries(Object.entries(quotes?.quotes ?? {}).map(([ticker, quote]) => [ticker, quote.price]));
  const investments = rates ? investmentAnalytics(holdings, stocks, mining, prices, currency, rates) : [];
  const projectSeries = rates ? projectAnalytics(entries, month, currency, rates) : [];
  const endDate = `${shiftMonth(month, 1)}-01`;
  const projectRows = rates ? projects.map((project) => ({ name: project.name, ...projectSummary(entries.filter((entry) => entry.project_id === project.id && entry.occurred_on < endDate), currency, rates) })) : [];
  const previous = series.at(-2);
  const delta = summary && previous ? { income: summary.income - previous.income, expense: summary.expense - previous.expense } : null;
  return <main className="mt-5 grid min-w-0 gap-5">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><h1 className="font-display text-2xl font-semibold">Аналитика</h1><Button asChild variant="ghost" size="icon"><Link to="/dashboard" aria-label="Вернуться в обзор"><ArrowLeft /></Link></Button></div>
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2"><Button variant="ghost" size="icon" aria-label="Предыдущий месяц" onClick={() => navigate({ search: { month: shiftMonth(month, -1) } })}><ChevronLeft /></Button><h2 className="min-w-0 text-center font-semibold capitalize">{new Intl.DateTimeFormat("ru-RU", { month: "long", year: "numeric" }).format(new Date(`${month}-01T12:00:00`))}</h2><Button variant="ghost" size="icon" aria-label="Следующий месяц" onClick={() => navigate({ search: { month: shiftMonth(month, 1) } })}><ChevronRight /></Button></div>
    <TotalCard title="Баланс за месяц" value={summary?.balance ?? null} currency={currency} onCurrency={chooseCurrency} note={note}><div className="grid grid-cols-2 gap-2"><TotalPill label="Доходы" value={summary ? formatMoney(summary.income, currency) : "…"} /><TotalPill label="Расходы" value={summary ? formatMoney(summary.expense, currency) : "…"} /></div></TotalCard>
    {!rates ? <p className="py-8 text-center text-muted-foreground">Загружаем курсы для диаграмм…</p> : <>
      <ChartSection title="Доходы и расходы" note="Последние 6 месяцев · в выбранной валюте по текущим курсам">
        {delta && <dl className="grid summary-grid gap-3 text-sm"><div><dt className="text-muted-foreground">Доходы к прошлому месяцу</dt><dd className="font-semibold">{delta.income > 0 ? "+" : ""}{formatMoney(delta.income, currency)}</dd></div><div><dt className="text-muted-foreground">Расходы к прошлому месяцу</dt><dd className="font-semibold">{delta.expense > 0 ? "+" : ""}{formatMoney(delta.expense, currency)}</dd></div></dl>}
        <TimeChart data={series} metrics={cashMetrics} currency={currency} />
        <h3 className="text-sm font-semibold">Тенденция баланса за месяц</h3><TimeChart data={series} metrics={[{ key: "balance", name: "Баланс", color: chartColors.investment }]} currency={currency} lines />
        <div className="grid min-w-0 gap-6 sm:grid-cols-2"><div className="min-w-0"><h3 className="text-sm font-semibold">Источники доходов</h3><DonutChart items={incomeCategories} currency={currency} label="Доходы по категориям" /></div><div className="min-w-0"><h3 className="text-sm font-semibold">Категории расходов</h3><DonutChart items={expenseCategories} currency={currency} label="Расходы по категориям" /></div></div>
      </ChartSection>
      <ChartSection title="Долги" note="Личные долги с процентами · займы Мишки учитываются отдельно">
        {debtData && <><h3 className="text-sm font-semibold">Непогашенные долги сейчас</h3><DonutChart items={[{ name: "Я должна", value: debtData.current.owed }, { name: "Мне должны", value: debtData.current.receivable }]} currency={currency} label="Непогашенные долги" /><h3 className="text-sm font-semibold">Остаток долга на конец месяца</h3><TimeChart data={debtData.series} metrics={debtMetrics} currency={currency} lines />{debtData.undated > 0 && <p className="text-xs text-muted-foreground">Без даты выдачи или возврата: {debtData.undated}. Эти записи не входят в тенденцию.</p>}</>}
      </ChartSection>
      <ChartSection title="Вложения" note="Текущая стоимость · вклады, бизнес, акции и биткоин">
        <ComparisonChart data={investments} metrics={investmentMetrics} currency={currency} />
        {quotesError && <p className="text-xs text-muted-foreground">{quotes ? "Показаны последние доступные цены акций." : "Цены акций пока недоступны; их стоимость не заменяется нулём."}</p>}
        <p className="text-xs text-muted-foreground">История стоимости вложений не записывалась. Доход к получению показан отдельно от капитала.</p>
      </ChartSection>
      <ChartSection title="Проекты" note="Отдельно от семейных доходов и расходов · по выбранный месяц включительно">
        {projects.length > 0 ? <><ComparisonChart data={projectRows} metrics={projectMetrics} currency={currency} /><h3 className="text-sm font-semibold">Вложения и поступления по месяцам</h3><TimeChart data={projectSeries} metrics={projectMetrics.slice(0, 2)} currency={currency} /><h3 className="text-sm font-semibold">Накопленная прибыль / убыток</h3><TimeChart data={projectSeries} metrics={[{ key: "cumulativeProfit", name: "Результат проектов", color: chartColors.profit }]} currency={currency} lines /></> : <p className="text-sm text-muted-foreground">Проектов пока нет</p>}
      </ChartSection>
    </>}
  </main>;
}