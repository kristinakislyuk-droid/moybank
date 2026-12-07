import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AmountField } from "@/components/budget/AmountField";
import { CategoryPicker } from "@/components/budget/CategoryPicker";
import { FormDrawer, Segmented } from "@/components/budget/FormDrawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { goalsQuery, holdingsQuery, kidQuery, miningQuery, stocksQuery, debtsQuery, quotesQuery, plannedQuery, removeRow, saveStock, type Stock } from "@/lib/data";
import { projectsQuery } from "@/lib/projects";
import { moveFinancialMoney } from "@/lib/financial-transfer";
import { getMoexQuotes } from "@/lib/moex.functions";
import { formatMoney, parseTransferAmount, stockPurchaseDebit, stockSaleQuantity, type Currency } from "@/lib/finance";
import { useRates } from "@/hooks/use-rates";
import { transferAccounts } from "@/lib/transfer";
import { stockPaymentCandidates } from "@/lib/planned";
import { amountText, FormError, useFormMutation } from "./mutations";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: Stock | null;
  initialSource?: string | undefined;
  initialSourceCurrency?: Currency | undefined;
}

const toNum = (v: string) => Number(v.replace(/[\s\u00a0]/g, "").replace(",", "."));

export function StockForm({ open, onOpenChange, editing, initialSource, initialSourceCurrency }: Props) {
  const [ticker, setTicker] = useState("");
  const [qty, setQty] = useState("");
  const [avg, setAvg] = useState("");
  const [mode, setMode] = useState<"purchase" | "existing">("purchase");
  const [sourceKey, setSourceKey] = useState("");
  const [debit, setDebit] = useState("");
  const [category, setCategory] = useState("Другое");
  const [date, setDate] = useState("");
  const [planId, setPlanId] = useState("none");
  const [projectCurrency, setProjectCurrency] = useState<Currency>(initialSourceCurrency ?? "BYN");
  const qc = useQueryClient();
  const { rates } = useRates();
  const { data: goals = [] } = useQuery({ ...goalsQuery, enabled: open });
  const { data: holdings = [] } = useQuery({ ...holdingsQuery, enabled: open });
  const { data: projects = [] } = useQuery({ ...projectsQuery, enabled: open });
  const { data: mining = [] } = useQuery({ ...miningQuery, enabled: open });
  const { data: stocks = [] } = useQuery({ ...stocksQuery, enabled: open });
  const { data: debts = [] } = useQuery({ ...debtsQuery, enabled: open });
  const { data: kid = [] } = useQuery({ ...kidQuery, enabled: open });
  const { data: sourceQuotes } = useQuery({ ...quotesQuery(stocks.map((stock) => stock.ticker)), enabled: open && stocks.length > 0 });
  const { data: plans = [] } = useQuery({ ...plannedQuery(date.slice(0, 7)), enabled: open && Boolean(date) });
  const accounts = useMemo(() => transferAccounts(goals, holdings, kid, { projects, mining, stocks, debts }), [goals, holdings, kid, projects, mining, stocks, debts]);
  const selectedSource = accounts.find((account) => account.key === sourceKey);
  const source = selectedSource?.kind === "project" ? { ...selectedSource, currency: projectCurrency } : selectedSource;
  const sourceStock = source?.kind === "stock" ? stocks.find((stock) => stock.id === source.id) : null;
  const salePrice = sourceStock ? sourceQuotes?.quotes[sourceStock.ticker]?.price ?? null : null;
  const candidates = useMemo(() => stockPaymentCandidates(plans, category, date.slice(0, 7)), [plans, category, date]);
  useEffect(() => { setPlanId(candidates.length === 1 ? candidates[0]?.id ?? "none" : "none"); }, [candidates]);
  useEffect(() => { if (!source) return; const value = stockPurchaseDebit(toNum(qty), toNum(avg), source.currency, rates); setDebit(value == null ? "" : source.kind === "stock" ? amountText(stockSaleQuantity(value, salePrice)) : amountText(value)); }, [source?.key, source?.currency, source?.kind, qty, avg, rates, salePrice]);

  useEffect(() => {
    if (!open) return;
    setTicker(editing?.ticker ?? "");
    setQty(amountText(editing?.quantity));
    setAvg(amountText(editing?.avg_price));
    setMode(editing ? "existing" : "purchase");
    setSourceKey(initialSource ?? ""); setProjectCurrency(initialSourceCurrency ?? "BYN"); setDebit(""); setCategory("Другое"); setPlanId("none");
    const now = new Date(); setDate(`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`);
  }, [open, editing, initialSource, initialSourceCurrency]);

  const close = () => onOpenChange(false);
  const save = useFormMutation(
    "stocks",
    async () => {
      const t = ticker.trim().toUpperCase();
      if (!/^[A-Z0-9]{1,12}$/.test(t)) throw new FormError("Тикер — латинские буквы, например SBER");
      const q = toNum(qty);
      if (!Number.isFinite(q) || q <= 0) throw new FormError("Сколько у вас акций?");
      let a: number | null = null;
      if (avg.trim()) {
        a = toNum(avg);
        if (!Number.isFinite(a) || a < 0) throw new FormError("Проверьте цену покупки");
      }
      if (!editing && mode === "purchase") {
        if (a == null || a <= 0) throw new FormError("Укажите цену покупки");
        if (!source) throw new FormError("Выберите, откуда списать деньги");
        if (parseTransferAmount(debit, source.kind === "stock" ? "BTC" : source.currency, source.balance) == null) throw new FormError("Проверьте сумму списания и остаток счёта");
        if (!date) throw new FormError("Укажите дату покупки");
        if (candidates.length > 1 && planId === "none") throw new FormError("Выберите, какую обязательную трату оплатить");
      }
      const { quotes, error } = await getMoexQuotes({ data: { tickers: [t] } });
      if (error) throw new FormError(error);
      const quote = quotes[t];
      if (!quote) throw new FormError(`Не нашла ${t} на Мосбирже`);
      if (!editing && mode === "purchase" && source && a != null) {
        const value = parseTransferAmount(debit, source.kind === "stock" ? "BTC" : source.currency, source.balance);
        if (value == null) throw new FormError("На счёте недостаточно денег");
        try { await moveFinancialMoney({ sourceKind: source.kind, sourceId: source.id, sourceCurrency: source.currency, target: { key: "stocks", kind: "stocks", name: "Акции", section: "Акции", currency: "RUB" }, amount: value, rates, ...(salePrice != null ? { salePrice } : {}), category, date, note: "", stock: { ticker: t, name: quote.name, quantity: q, price: a, ...(planId !== "none" ? { plannedId: planId } : {}) } }); }
        catch (error) { const message = typeof error === "object" && error != null && "message" in error ? String(error.message) : ""; throw new FormError(message.includes("NOT_ENOUGH") ? "На счёте недостаточно денег" : message.includes("ALREADY_PAID") ? "Эта обязательная трата уже оплачена" : "Не удалось записать покупку — деньги не списаны"); }
      } else await saveStock({ ticker: t, name: quote.name, quantity: q, avg_price: a }, editing?.id);
    },
    editing ? "Акции обновлены" : "Акции добавлены",
    () => { for (const key of ["holdings", "goals", "kid", "mining", "mining-entries", "projects", "debts", "transactions", "planned", "analytics"]) void qc.invalidateQueries({ queryKey: [key] }); close(); },
  );
  const del = useFormMutation("stocks", async () => { if (editing) await removeRow("stocks", editing.id); }, "Акции перемещены в корзину", close);

  return (
    <FormDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? editing.name ?? editing.ticker : "Акции Мосбиржи"}
      onSubmit={() => save.mutate()}
      saving={save.isPending}
      submitLabel={save.isPending ? "Проверяю…" : "Сохранить"}
      onDelete={editing ? () => del.mutate() : undefined}
      deleting={del.isPending}
    >
      {!editing && <Segmented value={mode} onChange={setMode} options={[{ value: "purchase", label: "Новая покупка" }, { value: "existing", label: "Уже куплены" }]} />}
      <div className="grid min-w-0 grid-cols-1 gap-2">
        <Label htmlFor="s-ticker">Тикер</Label>
        <Input
          id="s-ticker"
          autoCapitalize="characters"
          autoComplete="off"
          className="h-12 rounded-xl bg-card font-display text-lg uppercase"
          placeholder="SBER"
          value={ticker}
          onChange={(e) => setTicker(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
          maxLength={12}
        />
        <p className="text-xs text-muted-foreground">Например: SBER — Сбербанк, GAZP — Газпром, LKOH — Лукойл, YDEX — Яндекс</p>
      </div>
      {!editing && mode === "purchase" && <>
        <div className="grid min-w-0 gap-2"><Label htmlFor="stock-source">Откуда списать деньги</Label><Select value={sourceKey} onValueChange={setSourceKey}><SelectTrigger id="stock-source"><SelectValue placeholder="Выберите источник" /></SelectTrigger><SelectContent>{accounts.map((account) => <SelectItem key={account.key} value={account.key}>{account.section} · {account.name}{account.kind === "project" ? "" : account.kind === "stock" ? ` — ${account.balance} шт.` : ` — ${formatMoney(account.balance, account.currency)}`}</SelectItem>)}</SelectContent></Select>{accounts.length === 0 && <p className="text-sm text-muted-foreground">Добавьте счёт в сбережения или создайте копилку.</p>}</div>
        {source?.kind === "stock" ? <div className="grid gap-2"><Label htmlFor="stock-debit">Акций к продаже</Label><Input id="stock-debit" inputMode="decimal" value={debit} onChange={(e) => setDebit(e.target.value)} /></div> : source && <AmountField id="stock-debit" label={source.kind === "project" ? "Получено из проекта" : "Списать со счёта"} value={debit} onChange={setDebit} currency={source.currency} {...(source.kind === "project" ? { onCurrency: setProjectCurrency } : {})} size="md" />}
        <div className="grid min-w-0 gap-2"><Label htmlFor="stock-date">Дата покупки</Label><Input id="stock-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
        <CategoryPicker kind="expense" value={category} onChange={setCategory} />
        {candidates.length > 0 && <div className="grid min-w-0 gap-2"><Label htmlFor="stock-plan">Обязательная трата</Label><Select value={planId} onValueChange={(id) => { if (id === "none" || candidates.some((plan) => plan.id === id)) setPlanId(id); }}><SelectTrigger id="stock-plan"><SelectValue>{candidates.find((plan) => plan.id === planId)?.title ?? "Выбрать обязательную трату"}</SelectValue></SelectTrigger><SelectContent><SelectItem value="none">Выбрать обязательную трату</SelectItem>{candidates.map((plan) => <SelectItem key={plan.id} value={plan.id}>{plan.title} — {formatMoney(plan.amount, plan.currency)}</SelectItem>)}</SelectContent></Select></div>}
      </>}
      <div className="grid grid-cols-2 gap-3">
        <div className="grid min-w-0 grid-cols-1 gap-2">
          <Label htmlFor="s-qty">Сколько штук</Label>
          <Input id="s-qty" inputMode="decimal" className="h-12 rounded-xl bg-card" placeholder="10" value={qty} onChange={(e) => setQty(e.target.value)} />
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-2">
          <Label htmlFor="s-avg">Цена покупки, ₽</Label>
          <Input id="s-avg" inputMode="decimal" className="h-12 rounded-xl bg-card" placeholder="Необязательно" value={avg} onChange={(e) => setAvg(e.target.value)} />
        </div>
      </div>
    </FormDrawer>
  );
}
