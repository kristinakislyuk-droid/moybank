import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { ru } from "date-fns/locale";
import { CandlestickChart, Landmark, PiggyBank, Plus, TrendingDown, TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";

import { EmptyHint, Section } from "@/components/budget/Section";
import { TotalCard, TotalPill } from "@/components/budget/TotalCard";
import { GoalForm, GoalTopUp } from "@/components/budget/forms/GoalForm";
import { HoldingForm } from "@/components/budget/forms/HoldingForm";
import { StockForm } from "@/components/budget/forms/StockForm";
import { Button } from "@/components/ui/button";
import { useDisplayCurrency } from "@/hooks/use-display-currency";
import { useEditor } from "@/hooks/use-editor";
import { useRates } from "@/hooks/use-rates";
import {
  goalsQuery,
  holdingsQuery,
  quotesQuery,
  stocksQuery,
  type Goal,
  type Holding,
  type Stock,
} from "@/lib/data";
import {
  convert,
  formatMoney,
  goalProgress,
  investmentReturn,
  positionValue,
  totalIn,
} from "@/lib/finance";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/savings")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(goalsQuery),
      context.queryClient.ensureQueryData(holdingsQuery),
      context.queryClient.ensureQueryData(stocksQuery),
    ]),
  head: () => ({
    meta: [
      { title: "Накопления — Банк" },
      { name: "description", content: "Копилки, сбережения, инвестиции и акции Мосбиржи." },
      { property: "og:title", content: "Накопления — Банк" },
      { property: "og:description", content: "Копилки, сбережения, инвестиции и акции Мосбиржи." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SavingsPage,
});

function Change({ profit, pct, symbol }: { profit: string; pct: number; symbol?: boolean }) {
  const up = pct >= 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs font-semibold", up ? "text-income" : "text-expense")}>
      <Icon className="size-3.5" />
      {up && symbol !== false ? "+" : ""}
      {profit} · {up ? "+" : ""}
      {(pct * 100).toFixed(1).replace(".", ",")}%
    </span>
  );
}

function SavingsPage() {
  const { data: goals } = useSuspenseQuery(goalsQuery);
  const { data: holdings } = useSuspenseQuery(holdingsQuery);
  const { data: stocks } = useSuspenseQuery(stocksQuery);
  const { data: quotesResult, isLoading: quotesLoading } = useQuery(quotesQuery(stocks.map((s) => s.ticker)));
  const { rates, note } = useRates();
  const [currency, chooseCurrency] = useDisplayCurrency();

  const goalEditor = useEditor<Goal>();
  const [topUp, setTopUp] = useState<Goal | null>(null);
  const holdingEditor = useEditor<Holding>();
  const [holdingKind, setHoldingKind] = useState<Holding["kind"]>("savings");
  const stockEditor = useEditor<Stock>();

  const savings = holdings.filter((h) => h.kind === "savings");
  const investments = holdings.filter((h) => h.kind === "investment");
  const quotes = quotesResult?.quotes ?? {};

  const stockRub = stocks.reduce((sum, s) => sum + (positionValue(s.quantity, quotes[s.ticker]?.price ?? null) ?? 0), 0);

  const totals = useMemo(() => {
    if (!rates) return null;
    const g = totalIn(goals.map((x) => ({ amount: x.saved_amount, currency: x.currency })), currency, rates);
    const s = totalIn(savings, currency, rates);
    const i = totalIn(investments, currency, rates) + convert(stockRub, "RUB", currency, rates);
    return { g, s, i, all: g + s + i };
  }, [rates, goals, savings, investments, stockRub, currency]);

  const openHolding = (kind: Holding["kind"], item: Holding | null) => {
    setHoldingKind(kind);
    if (item) holdingEditor.openEdit(item);
    else holdingEditor.openNew();
  };

  return (
    <main className="mt-5 grid grid-cols-1 gap-6">
      <TotalCard title="Всего накоплено" value={totals?.all ?? null} currency={currency} onCurrency={chooseCurrency} note={note}>
        <div className="grid grid-cols-3 gap-2">
          <TotalPill label="Копилки" value={totals ? formatMoney(totals.g, currency) : "…"} />
          <TotalPill label="Сбережения" value={totals ? formatMoney(totals.s, currency) : "…"} />
          <TotalPill label="Инвестиции" value={totals ? formatMoney(totals.i, currency) : "…"} />
        </div>
      </TotalCard>

      <Section title="Копилки" onAdd={goalEditor.openNew}>
        {goals.length === 0 ? (
          <EmptyHint text="Копите на отпуск, телефон или подушку безопасности — заведите первую копилку." />
        ) : (
          <div className="grid gap-3">
            {goals.map((g) => {
              const p = goalProgress(g.saved_amount, g.target_amount);
              return (
                <div key={g.id} className="rounded-3xl border bg-card p-4 shadow-card">
                  <button type="button" className="flex w-full items-start gap-3 text-left" onClick={() => goalEditor.openEdit(g)}>
                    <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-accent text-accent-foreground">
                      <PiggyBank className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{g.name}</span>
                      <span className="block text-sm text-muted-foreground">
                        {formatMoney(g.saved_amount, g.currency)} из {formatMoney(g.target_amount, g.currency)}
                      </span>
                    </span>
                    <span className="font-display text-lg font-semibold">{Math.round(p * 100)}%</span>
                  </button>
                  <div className="mt-3 h-2.5 rounded-full bg-muted">
                    <div className="h-full rounded-full bg-income transition-all" style={{ width: `${Math.max(p * 100, 2)}%` }} />
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">
                      {p >= 1
                        ? "Цель достигнута 🎉"
                        : g.deadline
                          ? `до ${format(parseISO(g.deadline), "d MMMM yyyy", { locale: ru })}`
                          : `осталось ${formatMoney(g.target_amount - g.saved_amount, g.currency)}`}
                    </span>
                    <Button size="sm" variant="secondary" onClick={() => setTopUp(g)}>
                      <Plus /> Пополнить
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Section>

      <Section title="Сбережения" onAdd={() => openHolding("savings", null)}>
        {savings.length === 0 ? (
          <EmptyHint text="Деньги на депозите, наличные или на карте — запишите, где и сколько лежит." />
        ) : (
          <ul className="overflow-hidden rounded-3xl border bg-card shadow-card">
            {savings.map((h) => (
              <li key={h.id} className="border-b last:border-b-0">
                <button type="button" onClick={() => openHolding("savings", h)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/60">
                  <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-income-soft text-income">
                    <Landmark className="size-[18px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{h.name}</span>
                    {h.note && <span className="block truncate text-sm text-muted-foreground">{h.note}</span>}
                  </span>
                  <span className="font-semibold">{formatMoney(h.amount, h.currency)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Инвестиции" onAdd={() => openHolding("investment", null)}>
        {investments.length === 0 ? (
          <EmptyHint text="Крипта, облигации, металлы — всё, что может расти в цене." />
        ) : (
          <ul className="overflow-hidden rounded-3xl border bg-card shadow-card">
            {investments.map((h) => {
              const r = investmentReturn(h.amount, h.invested);
              return (
                <li key={h.id} className="border-b last:border-b-0">
                  <button type="button" onClick={() => openHolding("investment", h)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/60">
                    <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-secondary text-foreground">
                      <TrendingUp className="size-[18px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{h.name}</span>
                      {r ? (
                        <Change profit={formatMoney(Math.abs(r.profit), h.currency)} pct={r.pct} />
                      ) : (
                        h.note && <span className="block truncate text-sm text-muted-foreground">{h.note}</span>
                      )}
                    </span>
                    <span className="font-semibold">{formatMoney(h.amount, h.currency)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <Section title="Акции Мосбиржи" onAdd={stockEditor.openNew}>
        {stocks.length === 0 ? (
          <EmptyHint text="Добавьте акции по тикеру — цены будут обновляться с Московской биржи." />
        ) : (
          <>
            <ul className="overflow-hidden rounded-3xl border bg-card shadow-card">
              {stocks.map((s) => {
                const q = quotes[s.ticker];
                const value = positionValue(s.quantity, q?.price ?? null);
                const r = value != null && s.avg_price != null ? investmentReturn(value, s.avg_price * s.quantity) : null;
                return (
                  <li key={s.id} className="border-b last:border-b-0">
                    <button type="button" onClick={() => stockEditor.openEdit(s)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/60">
                      <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-ink text-[10px] font-bold tracking-tight text-ink-foreground">
                        {s.ticker.slice(0, 5)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{q?.name ?? s.name ?? s.ticker}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {String(s.quantity).replace(".", ",")} шт ×{" "}
                          {q?.price != null ? formatMoney(q.price, "RUB") : quotesLoading ? "…" : "нет цены"}
                        </span>
                        {r && <Change profit={formatMoney(Math.abs(r.profit), "RUB")} pct={r.pct} />}
                      </span>
                      <span className="text-right">
                        <span className="block font-semibold">{value != null ? formatMoney(value, "RUB") : "—"}</span>
                        {value != null && rates && currency !== "RUB" && (
                          <span className="block text-xs text-muted-foreground">
                            ≈ {formatMoney(convert(value, "RUB", currency, rates), currency)}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 flex items-center gap-1.5 px-1 text-[11px] text-muted-foreground">
              <CandlestickChart className="size-3.5" />
              {quotesResult?.error ?? "Цены Мосбиржи, обновляются раз в минуту"}
            </p>
          </>
        )}
      </Section>

      <GoalForm open={goalEditor.open} onOpenChange={goalEditor.setOpen} editing={goalEditor.editing} defaultCurrency={currency} />
      <GoalTopUp goal={topUp} onOpenChange={(o) => !o && setTopUp(null)} />
      <HoldingForm
        open={holdingEditor.open}
        onOpenChange={holdingEditor.setOpen}
        kind={holdingKind}
        editing={holdingEditor.editing}
        defaultCurrency={currency}
      />
      <StockForm open={stockEditor.open} onOpenChange={stockEditor.setOpen} editing={stockEditor.editing} />
    </main>
  );
}
