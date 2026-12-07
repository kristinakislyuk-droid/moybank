import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Bitcoin, CandlestickChart, FolderKanban, Landmark, Pencil, Pickaxe, Plus, TrendingDown, TrendingUp, ArrowUpRight } from "lucide-react";
import { useMemo, useState } from "react";

import { GoalCard } from "@/components/budget/Goals";
import { InvestmentIncome } from "@/components/budget/InvestmentIncome";
import { DividendHistory } from "@/components/budget/DividendHistory";
import { DividendForm } from "@/components/budget/forms/DividendForm";
import { dividendsQuery, type StockDividend } from "@/lib/dividends";
import { miningEntriesQuery, MINING_KIND, type MiningEntry } from "@/lib/mining-entries";
import { EmptyHint, Section } from "@/components/budget/Section";
import { TotalCard, TotalPill } from "@/components/budget/TotalCard";
import { GoalForm, GoalTopUp } from "@/components/budget/forms/GoalForm";
import { HoldingForm } from "@/components/budget/forms/HoldingForm";
import { MiningAdd, MiningForm } from "@/components/budget/forms/MiningForm";
import { StockForm } from "@/components/budget/forms/StockForm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormDrawer } from "@/components/budget/FormDrawer";
import { FormError, useFormMutation } from "@/components/budget/forms/mutations";
import { renameSection, sectionNamesQuery } from "@/lib/section-names";
import { useDisplayCurrency } from "@/hooks/use-display-currency";
import { useEditor } from "@/hooks/use-editor";
import { useRates } from "@/hooks/use-rates";
import {
  goalsQuery,
  holdingsQuery,
  miningQuery,
  quotesQuery,
  stocksQuery,
  type Goal,
  type Holding,
  type Mining,
  type Stock,
} from "@/lib/data";
import { convert, formatMoney, investmentIncome, investmentReturn, miningStats, miningBalance, miningInvested, miningAcquisitionPrices, positionValue, totalIn } from "@/lib/finance";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/savings")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(goalsQuery),
      context.queryClient.ensureQueryData(holdingsQuery),
      context.queryClient.ensureQueryData(stocksQuery),
      context.queryClient.ensureQueryData(miningQuery),
      context.queryClient.ensureQueryData(sectionNamesQuery),
      context.queryClient.ensureQueryData(dividendsQuery),
      context.queryClient.ensureQueryData(miningEntriesQuery),
    ]),
  head: () => ({
    meta: [
      { title: "Накопления — Банк" },
      { name: "description", content: "Подушка безопасности, сбережения, инвестиции, майнинг, акции Мосбиржи и история дивидендов." },
      { property: "og:title", content: "Накопления — Банк" },
      { property: "og:description", content: "Подушка безопасности, сбережения, инвестиции, майнинг, акции Мосбиржи и история дивидендов." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SavingsPage,
});

function Change({ profit, pct }: { profit: string; pct: number }) {
  const up = pct >= 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs font-semibold", up ? "text-income" : "text-expense")}>
      <Icon className="size-3.5" />
      {up ? "+" : "−"}
      {profit} · {up ? "+" : ""}
      {(pct * 100).toFixed(1).replace(".", ",")}%
    </span>
  );
}

function SubHead({ icon: Icon, title, onAdd, addLabel, onRename }: { icon: typeof Pickaxe; title: string; onAdd: () => void; addLabel: string; onRename: () => void }) {
  return (
    <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-1">
      <h3 className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-muted-foreground">
        <Icon className="size-4 shrink-0" /> <span className="min-w-0">{title}</span>
      </h3>
      <div className="flex shrink-0 items-center gap-1"><Button variant="ghost" size="icon" aria-label={`Переименовать ${title}`} title="Переименовать раздел" onClick={onRename}><Pencil /></Button>
      <Button variant="ghost" size="sm" onClick={onAdd} aria-label={addLabel}>
        <Plus /> Добавить
      </Button>
      </div>
    </div>
  );
}

function SavingsPage() {
  const { data: goals } = useSuspenseQuery(goalsQuery);
  const { data: holdings } = useSuspenseQuery(holdingsQuery);
  const { data: stocks } = useSuspenseQuery(stocksQuery);
  const { data: dividends } = useSuspenseQuery(dividendsQuery);
  const { data: miningEntries } = useSuspenseQuery(miningEntriesQuery);
  const { data: mining } = useSuspenseQuery(miningQuery);
  const { data: sectionNames } = useSuspenseQuery(sectionNamesQuery);
  const [renaming, setRenaming] = useState<"mining" | "stocks" | null>(null);
  const [sectionName, setSectionName] = useState("");
  const rename = useFormMutation("section-names", async () => { if (!renaming) return; if (!sectionName.trim()) throw new FormError("Введите название раздела"); await renameSection(renaming, sectionName); }, "Раздел переименован", () => setRenaming(null));
  const {
    data: quotesResult,
    isLoading: quotesLoading,
    isError: quotesError,
    dataUpdatedAt: quotesUpdatedAt,
  } = useQuery(quotesQuery(stocks.map((s) => s.ticker)));
  const { rates, note } = useRates();
  const [currency, chooseCurrency] = useDisplayCurrency();

  const goalEditor = useEditor<Goal>();
  const [topUp, setTopUp] = useState<Goal | null>(null);
  const holdingEditor = useEditor<Holding>();
  const [holdingKind, setHoldingKind] = useState<Holding["kind"]>("savings");
  const stockEditor = useEditor<Stock>();
  const dividendEditor = useEditor<StockDividend>();
  const [dividendStock, setDividendStock] = useState<Stock | null>(null);
  const miningEditor = useEditor<Mining>();
  const [mineAdd, setMineAdd] = useState<Mining | null>(null);
  const [miningEditing, setMiningEditing] = useState<MiningEntry | null>(null);
  const [mineMode, setMineMode] = useState<"add" | "withdraw" | "return" | "buy">("add");

  const cushions = goals.filter((g) => g.kind === "cushion");
  const savings = holdings.filter((h) => h.kind === "savings");
  const investments = holdings.filter((h) => h.kind === "investment");
  const quotes = quotesResult?.quotes ?? {};

  const stockRub = stocks.reduce((sum, s) => sum + (positionValue(s.quantity, quotes[s.ticker]?.price ?? null) ?? 0), 0);
  const stockCost = stocks.reduce((sum, s) => sum + (s.avg_price != null ? s.avg_price * s.quantity : 0), 0);
  const stockCostKnown = stocks.length > 0 && stocks.every((s) => s.avg_price != null);
  const allPriced = stocks.length > 0 && stocks.every((s) => quotes[s.ticker]?.price != null);
  const minedBtc = mining.reduce((s, m) => s + miningBalance(m.mined_btc, m.withdrawn_btc, m.returned_btc, m.purchased_btc), 0);

  const totals = useMemo(() => {
    if (!rates) return null;
    const c = totalIn(cushions.map((x) => ({ amount: x.saved_amount, currency: x.currency })), currency, rates);
    const s = totalIn(savings, currency, rates);
    const i =
      totalIn(investments, currency, rates) +
      convert(stockRub, "RUB", currency, rates) +
      convert(minedBtc, "BTC", currency, rates);
    return { c, s, i, all: c + s + i };
  }, [rates, cushions, savings, investments, stockRub, minedBtc, currency]);

  const openHolding = (kind: Holding["kind"], item: Holding | null) => {
    setHoldingKind(kind);
    if (item) holdingEditor.openEdit(item);
    else holdingEditor.openNew();
  };

  return (
    <main className="mt-5 grid grid-cols-1 gap-6">
      <Button asChild variant="outline"><Link to="/projects"><FolderKanban /> Проекты</Link></Button>
      <TotalCard title="Всего накоплено" value={totals?.all ?? null} currency={currency} onCurrency={chooseCurrency} note={note}>
        <div className="grid grid-cols-3 gap-2">
          <TotalPill label="Подушка" value={totals ? formatMoney(totals.c, currency) : "…"} />
          <TotalPill label="Сбережения" value={totals ? formatMoney(totals.s, currency) : "…"} />
          <TotalPill label="Инвестиции" value={totals ? formatMoney(totals.i, currency) : "…"} />
        </div>
      </TotalCard>

      <Section title="Подушка безопасности" onAdd={cushions.length === 0 ? goalEditor.openNew : undefined}>
        {cushions.length === 0 ? (
          <EmptyHint
            text="Запас на 3–6 месяцев жизни на случай непредвиденного. Задайте сумму — и отслеживайте, сколько уже отложено."
            action={
              <Button size="sm" onClick={goalEditor.openNew}>
                <Plus /> Начать копить
              </Button>
            }
          />
        ) : (
          <div className="grid gap-3">
            {cushions.map((g) => (
              <GoalCard key={g.id} goal={g} onEdit={() => goalEditor.openEdit(g)} onTopUp={() => setTopUp(g)} />
            ))}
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
                    <span className="block min-w-0 whitespace-normal [overflow-wrap:anywhere] font-semibold">{h.name}</span>
                    {h.note && <span className="block min-w-0 whitespace-normal [overflow-wrap:anywhere] text-sm text-muted-foreground">{h.note}</span>}
                  </span>
                  <span className="font-semibold">{formatMoney(h.amount, h.currency)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Инвестиции" onAdd={() => openHolding("investment", null)}>
        {rates && investments.some((h) => investmentIncome(h)) && <p className="mb-3 px-1 text-sm">Мне должны доход: <span className="font-semibold text-income">{formatMoney(totalIn(investments.map((h) => ({ amount: investmentIncome(h)?.owed ?? 0, currency: h.currency })), currency, rates), currency)}</span></p>}
        {investments.length === 0 ? (
          <EmptyHint text="Облигации, металлы, вклады в бизнес — всё, что может расти в цене." />
        ) : (
          <ul className="overflow-hidden rounded-3xl border bg-card shadow-card">
            {investments.map((h) => {
              const r = investmentReturn(h.amount, h.invested);
              return (
                <li key={h.id} className="border-b last:border-b-0">
                  <Button type="button" variant="ghost" onClick={() => openHolding("investment", h)} className="flex h-auto w-full items-center justify-start gap-3 rounded-none px-4 py-3 text-left">
                    <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-secondary text-foreground">
                      <TrendingUp className="size-[18px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block min-w-0 whitespace-normal [overflow-wrap:anywhere] font-semibold">{h.name}</span>
                      {r && !investmentIncome(h) ? (
                        <Change profit={formatMoney(Math.abs(r.profit), h.currency)} pct={r.pct} />
                      ) : (
                        h.note && <span className="block min-w-0 whitespace-normal [overflow-wrap:anywhere] text-sm text-muted-foreground">{h.note}</span>
                      )}
                    </span>
                    <span className="min-w-0 font-semibold">{formatMoney(h.amount, h.currency)}</span>
                  </Button>
                  {investmentIncome(h) && <div className="px-4 pb-3"><p className="mb-2 text-xs text-muted-foreground">{h.interest_pct != null ? `${h.interest_pct}%` : formatMoney(h.payout_amount ?? 0, h.currency)} · {h.yield_period === "once" ? "разово" : h.yield_period === "month" ? `${h.yield_periods} мес.` : `${h.yield_periods} лет`}</p><InvestmentIncome value={h} /></div>}
                </li>
              );
            })}
          </ul>
        )}

        <SubHead icon={Pickaxe} title={sectionNames.mining_title} onAdd={miningEditor.openNew} addLabel="Добавить майнинг" onRename={() => { setSectionName(sectionNames.mining_title); setRenaming("mining"); }} />
        <p className="mb-2 px-1 text-sm text-muted-foreground">Цена 1 BTC: <span className="font-semibold text-foreground">{rates ? formatMoney(convert(1, "BTC", "USD", rates), "USD") : "Курс недоступен"}</span></p>
        {mining.length === 0 ? (
          <EmptyHint text="Запишите, сколько вложено в оборудование в долларах, и добавляйте добытые биткоины — посчитаю, сколько они стоят сейчас." />
        ) : (
          <div className="grid gap-3">
            {mining.map((m) => {
              const balance = miningBalance(m.mined_btc, m.withdrawn_btc, m.returned_btc, m.purchased_btc);
              const st = rates ? miningStats(miningInvested(m.invested_usd, m.purchased_usd), balance, rates) : null;
              const acquisition = miningAcquisitionPrices(m);
              return (
                <div key={m.id} className="rounded-3xl border bg-card p-4 shadow-card">
                  <button type="button" className="flex w-full items-center gap-3 text-left" onClick={() => miningEditor.openEdit(m)}>
                    <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-accent text-accent-foreground">
                      <Bitcoin className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block min-w-0 whitespace-normal [overflow-wrap:anywhere] font-semibold">{m.name}</span>
                      {m.withdrawn_btc === m.returned_btc && st?.pct != null && <Change profit={formatMoney(Math.abs(st.profitUsd), "USD")} pct={st.pct} />}
                    </span>
                  </button>
                  <dl className="mt-3 grid summary-grid gap-2 text-center">
                    <div className="rounded-2xl bg-secondary p-2.5">
                      <dt className="text-[11px] text-muted-foreground">Вложено</dt>
                      <dd className="min-w-0 whitespace-normal text-sm font-semibold">{formatMoney(miningInvested(m.invested_usd, m.purchased_usd), "USD")}</dd>
                    </div>
                    <div className="rounded-2xl bg-secondary p-2.5">
                      <dt className="text-[11px] text-muted-foreground">Всего добыто</dt>
                      <dd className="min-w-0 whitespace-normal [overflow-wrap:anywhere] text-sm font-semibold">{formatMoney(m.mined_btc, "BTC")}</dd>
                    </div>
                    <div className="rounded-2xl bg-secondary p-2.5">
                      <dt className="text-[11px] text-muted-foreground">Всего куплено</dt>
                      <dd className="text-sm font-semibold">{formatMoney(m.purchased_btc, "BTC")}</dd>
                    </div>
                    <div className="rounded-2xl bg-secondary p-2.5">
                      <dt className="text-[11px] text-muted-foreground">На покупку BTC</dt>
                      <dd className="text-sm font-semibold">{formatMoney(m.purchased_usd, "USD")}</dd>
                    </div>
                    <div className="rounded-2xl bg-secondary p-2.5">
                      <dt className="text-[11px] text-muted-foreground">Всего снято</dt>
                      <dd className="text-sm font-semibold">{formatMoney(m.withdrawn_btc, "BTC")}</dd>
                    </div>
                    <div className="rounded-2xl bg-secondary p-2.5">
                      <dt className="text-[11px] text-muted-foreground">Всего возвращено</dt>
                      <dd className="text-sm font-semibold">{formatMoney(m.returned_btc, "BTC")}</dd>
                    </div>
                    <div className="rounded-2xl bg-secondary p-2.5">
                      <dt className="text-[11px] text-muted-foreground">Осталось биткоинов</dt>
                      <dd className="text-sm font-semibold">{formatMoney(balance, "BTC")}</dd>
                    </div>
                    <div className="rounded-2xl bg-secondary p-2.5">
                      <dt className="text-[11px] text-muted-foreground">Остаток в долларах</dt>
                      <dd className="min-w-0 whitespace-normal [overflow-wrap:anywhere] text-sm font-semibold">{st ? formatMoney(st.valueUsd, "USD") : "…"}</dd>
                    </div>
                  </dl>
                  <dl className="mt-3 grid min-w-0 gap-2 text-sm">
                    <div className="flex min-w-0 flex-wrap justify-between gap-2"><dt>Средняя цена покупки 1 BTC</dt><dd className="font-semibold">{acquisition.purchased == null ? "—" : formatMoney(acquisition.purchased, "USD")}</dd></div>
                    <div className="flex min-w-0 flex-wrap justify-between gap-2"><dt>Средняя цена добычи 1 BTC</dt><dd className="font-semibold">{acquisition.mined == null ? "—" : formatMoney(acquisition.mined, "USD")}</dd></div>
                    <div className="flex min-w-0 flex-wrap justify-between gap-2"><dt>Средняя цена 1 BTC с указанной ценой</dt><dd className="font-semibold">{acquisition.combined == null ? "—" : formatMoney(acquisition.combined, "USD")}</dd></div>
                    {acquisition.unpriced > 0 && <div className="flex min-w-0 flex-wrap justify-between gap-2 text-xs text-muted-foreground"><dt>Добыто без указанной цены</dt><dd>{formatMoney(acquisition.unpriced, "BTC")}</dd></div>}
                  </dl>
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Button size="sm" variant="secondary" onClick={() => { setMineMode("add"); setMineAdd(m); }}>
                    <Pickaxe /> Записать добычу
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => { setMineMode("withdraw"); setMineAdd(m); }}>
                    <ArrowUpRight /> Записать снятие
                  </Button>
                   <Button size="sm" variant="outline" onClick={() => { setMineMode("return"); setMineAdd(m); }}>
                     <Bitcoin /> Вернуть снятый биткоин
                   </Button>
                   <Button size="sm" variant="outline" onClick={() => { setMineMode("buy"); setMineAdd(m); }}><Bitcoin /> Записать покупку BTC</Button>
                  </div>
                  <div className="mt-4 grid min-w-0 gap-2 border-t pt-3"><h4 className="text-sm font-semibold">История биткоина</h4><ul className="divide-y">{miningEntries.filter((entry) => entry.mining_id === m.id).map((entry) => <li key={entry.id}><Button variant="ghost" className="grid h-auto w-full min-w-0 grid-cols-1 justify-start gap-1 rounded-none px-0 py-3 text-left" disabled={entry.transfer_locked} title={entry.transfer_locked ? "Связано с переводом" : "Изменить запись"} onClick={() => { setMiningEditing(entry); setMineMode(entry.kind); setMineAdd(m); }}><span className="flex min-w-0 flex-wrap justify-between gap-2"><span>{MINING_KIND[entry.kind]}</span><span>{formatMoney(entry.btc, "BTC")}</span></span><span className="text-xs font-normal text-muted-foreground">{entry.occurred_on ? new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium" }).format(new Date(`${entry.occurred_on}T12:00:00`)) : "Дата неизвестна"}{entry.price_usd != null ? ` · 1 BTC: ${formatMoney(entry.price_usd, "USD")}` : ""}</span>{entry.usd_amount > 0 && <span className="text-xs font-normal">{entry.kind === "buy" ? "Потрачено" : "Стоимость при добыче"}: {formatMoney(entry.usd_amount, "USD")}</span>}{entry.note && <span className="text-xs font-normal text-muted-foreground">{entry.note}</span>}</Button></li>)}</ul></div>
                </div>
              );
            })}
          </div>
        )}

        <SubHead icon={CandlestickChart} title={sectionNames.stocks_title} onAdd={stockEditor.openNew} addLabel="Добавить акции" onRename={() => { setSectionName(sectionNames.stocks_title); setRenaming("stocks"); }} />
        {stocks.length === 0 ? (
          <EmptyHint text="Добавьте акции по тикеру — цены будут обновляться с Московской биржи." />
        ) : (
          <>
            <div className="mb-2 flex items-end justify-between rounded-3xl bg-secondary px-4 py-3">
              <div>
                <p className="text-xs text-muted-foreground">Все акции сейчас</p>
                <p className="font-display text-xl font-semibold">{quotesLoading ? "…" : allPriced ? formatMoney(Math.round(stockRub * 100) / 100, "RUB") : "нет цен"}</p>
                {stockCostKnown && allPriced && stockCost > 0 && (
                  <Change profit={formatMoney(Math.abs(Math.round((stockRub - stockCost) * 100) / 100), "RUB")} pct={(stockRub - stockCost) / stockCost} />
                )}
              </div>
              {rates && currency !== "RUB" && allPriced && (
                <p className="text-right text-sm text-muted-foreground">≈ {formatMoney(convert(stockRub, "RUB", currency, rates), currency)}</p>
              )}
            </div>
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
                        <span className="block min-w-0 whitespace-normal [overflow-wrap:anywhere] font-semibold">{q?.name ?? s.name ?? s.ticker}</span>
                        <span className="block min-w-0 whitespace-normal [overflow-wrap:anywhere] text-xs text-muted-foreground">
                          {String(s.quantity).replace(".", ",")} шт ×{" "}
                          {q?.price != null ? formatMoney(q.price, "RUB") : quotesLoading ? "…" : "нет цены"}
                        </span>
                        {r && <Change profit={formatMoney(Math.abs(r.profit), "RUB")} pct={r.pct} />}
                      </span>
                      <span className="text-right">
                        <span className="block font-semibold">{value != null ? formatMoney(value, "RUB") : "—"}</span>
                        {value != null && rates && currency !== "RUB" && (
                          <span className="block text-xs text-muted-foreground">≈ {formatMoney(convert(value, "RUB", currency, rates), currency)}</span>
                        )}
                      </span>
                    </button>
                    <div className="px-4 pb-3"><Button variant="outline" size="sm" aria-label={`Записать дивиденды ${s.ticker}`} onClick={() => { setDividendStock(s); dividendEditor.openNew(); }}><Plus /> Записать дивиденды</Button></div>
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 flex items-start gap-1.5 px-1 text-[11px] text-muted-foreground">
              <CandlestickChart className="mt-px size-3.5 shrink-0" />
              {quotesError
                ? quotesResult
                  ? "Не удалось обновить — показаны последние доступные цены"
                  : "Мосбиржа временно недоступна · повторяю автоматически"
                : `Цены Мосбиржи · обновлено ${new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(quotesUpdatedAt)} · каждые 15 секунд`}
            </p>
          </>
        )}
      </Section>

      <Section title="Дивиденды"><DividendHistory entries={dividends} onEdit={(entry) => { setDividendStock(null); dividendEditor.openEdit(entry); }} /></Section>

      <GoalForm open={goalEditor.open} onOpenChange={goalEditor.setOpen} editing={goalEditor.editing} defaultCurrency={currency} kind="cushion" />
      <GoalTopUp goal={topUp} onOpenChange={(o) => !o && setTopUp(null)} />
      <HoldingForm open={holdingEditor.open} onOpenChange={holdingEditor.setOpen} kind={holdingKind} editing={holdingEditor.editing} defaultCurrency={currency} />
      <StockForm open={stockEditor.open} onOpenChange={stockEditor.setOpen} editing={stockEditor.editing} />
      <DividendForm open={dividendEditor.open} onOpenChange={dividendEditor.setOpen} stock={dividendStock} editing={dividendEditor.editing} />
      <MiningForm open={miningEditor.open} onOpenChange={miningEditor.setOpen} editing={miningEditor.editing} />
      <MiningAdd item={mineAdd} initialMode={mineMode} editing={miningEditing} onOpenChange={(o) => { if (!o) { setMineAdd(null); setMiningEditing(null); } }} />
      <FormDrawer open={renaming != null} onOpenChange={(open) => { if (!open) setRenaming(null); }} title="Название раздела" onSubmit={() => rename.mutate()} saving={rename.isPending}><div className="grid min-w-0 gap-2"><Label htmlFor="section-name">Название</Label><Input id="section-name" value={sectionName} onChange={(e) => setSectionName(e.target.value)} maxLength={80} /></div></FormDrawer>
    </main>
  );
}
