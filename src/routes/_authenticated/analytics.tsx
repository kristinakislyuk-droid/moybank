import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CategoryBreakdown } from "@/components/budget/Overview";
import { TotalCard, TotalPill } from "@/components/budget/TotalCard";
import { Button } from "@/components/ui/button";
import { useDisplayCurrency } from "@/hooks/use-display-currency";
import { useRates } from "@/hooks/use-rates";
import { analyticsTransactionsQuery } from "@/lib/analytics";
import { byCategory, currentMonth, formatMoney, monthlyAnalytics, shiftMonth, summarize } from "@/lib/finance";

export const Route = createFileRoute("/_authenticated/analytics")({
  validateSearch: (search: Record<string, unknown>): { month?: string } => typeof search["month"] === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(search["month"]) ? { month: search["month"] } : {},
  loaderDeps: ({ search }) => ({ month: search.month ?? currentMonth() }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(analyticsTransactionsQuery(deps.month)),
  head: () => ({ meta: [
    { title: "Аналитика — Банк" }, { name: "description", content: "Динамика доходов и расходов, баланс по месяцам и категории трат." },
    { property: "og:title", content: "Аналитика — Банк" }, { property: "og:description", content: "Динамика доходов и расходов, баланс по месяцам и категории трат." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: AnalyticsPage,
});

function AnalyticsPage() {
  const { month = currentMonth() } = Route.useSearch();
  const navigate = useNavigate({ from: "/analytics" });
  const { data: txns } = useSuspenseQuery(analyticsTransactionsQuery(month));
  const [currency, chooseCurrency] = useDisplayCurrency();
  const { rates, note } = useRates();
  const current = txns.filter((txn) => txn.occurred_on.startsWith(month));
  const summary = rates ? summarize(current, currency, rates) : null;
  const series = rates ? monthlyAnalytics(txns, month, currency, rates) : [];
  const categories = rates ? byCategory(current, "expense", currency, rates) : [];
  return <main className="mt-5 grid min-w-0 gap-5">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><h1 className="font-display text-2xl font-semibold">Аналитика</h1><Button asChild variant="ghost" size="icon"><Link to="/dashboard" aria-label="Вернуться в обзор"><ArrowLeft /></Link></Button></div>
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2"><Button variant="ghost" size="icon" aria-label="Предыдущий месяц" onClick={() => navigate({ search: { month: shiftMonth(month, -1) } })}><ChevronLeft /></Button><h2 className="min-w-0 text-center font-semibold capitalize">{new Intl.DateTimeFormat("ru-RU", { month: "long", year: "numeric" }).format(new Date(`${month}-01T12:00:00`))}</h2><Button variant="ghost" size="icon" aria-label="Следующий месяц" onClick={() => navigate({ search: { month: shiftMonth(month, 1) } })}><ChevronRight /></Button></div>
    <TotalCard title="Баланс за месяц" value={summary?.balance ?? null} currency={currency} onCurrency={chooseCurrency} note={note}><div className="grid grid-cols-2 gap-2"><TotalPill label="Доходы" value={summary ? formatMoney(summary.income, currency) : "…"} /><TotalPill label="Расходы" value={summary ? formatMoney(summary.expense, currency) : "…"} /></div></TotalCard>
    <section className="grid min-w-0 gap-3"><h2 className="font-semibold">Последние 6 месяцев</h2><div className="h-64 min-w-0 w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={series} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}><CartesianGrid stroke="var(--border)" vertical={false} /><XAxis dataKey="month" tickFormatter={(value: string) => new Intl.DateTimeFormat("ru-RU", { month: "short" }).format(new Date(`${value}-01T12:00:00`))} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} /><YAxis width={42} tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} /><Tooltip formatter={(value) => formatMoney(Number(value), currency)} contentStyle={{ background: "var(--popover)", color: "var(--popover-foreground)", borderColor: "var(--border)", borderRadius: 8 }} /><Legend /><Bar dataKey="income" name="Доходы" fill="var(--income)" isAnimationActive={false} /><Bar dataKey="expense" name="Расходы" fill="var(--expense)" isAnimationActive={false} /></BarChart></ResponsiveContainer></div>
      <ul className="divide-y border-y">{series.map((row) => <li key={row.month} className="grid min-w-0 gap-2 py-3 text-sm"><p className="font-semibold capitalize">{new Intl.DateTimeFormat("ru-RU", { month: "long", year: "numeric" }).format(new Date(`${row.month}-01T12:00:00`))}</p><dl className="grid summary-grid gap-2"><div><dt className="text-muted-foreground">Доходы</dt><dd className="text-income">{formatMoney(row.income, currency)}</dd></div><div><dt className="text-muted-foreground">Расходы</dt><dd className="text-expense">{formatMoney(row.expense, currency)}</dd></div><div><dt className="text-muted-foreground">Баланс</dt><dd className="font-semibold">{formatMoney(row.balance, currency)}</dd></div></dl></li>)}</ul>
    </section>
    {categories.length > 0 ? <CategoryBreakdown items={categories} currency={currency} /> : <p className="text-muted-foreground">Расходов за этот месяц нет</p>}
  </main>;
}