import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AmountField } from "@/components/budget/AmountField";
import { CategoryPicker } from "@/components/budget/CategoryPicker";
import { FormDrawer, Segmented } from "@/components/budget/FormDrawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { goalsQuery, holdingsQuery, plannedQuery, removeRow, saveStock, type Stock } from "@/lib/data";
import { getMoexQuotes } from "@/lib/moex.functions";
import { formatMoney, parseTransferAmount, stockPurchaseDebit } from "@/lib/finance";
import { useRates } from "@/hooks/use-rates";
import { transferAccounts } from "@/lib/transfer";
import { stockPaymentCandidates } from "@/lib/planned";
import { purchaseStock } from "@/lib/stock-purchase";
import { amountText, FormError, useFormMutation } from "./mutations";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: Stock | null;
}

const toNum = (v: string) => Number(v.replace(/[\s\u00a0]/g, "").replace(",", "."));

export function StockForm({ open, onOpenChange, editing }: Props) {
  const [ticker, setTicker] = useState("");
  const [qty, setQty] = useState("");
  const [avg, setAvg] = useState("");
  const [mode, setMode] = useState<"purchase" | "existing">("purchase");
  const [sourceKey, setSourceKey] = useState("");
  const [debit, setDebit] = useState("");
  const [category, setCategory] = useState("Другое");
  const [date, setDate] = useState("");
  const [planId, setPlanId] = useState("none");
  const qc = useQueryClient();
  const { rates } = useRates();
  const { data: goals = [] } = useQuery({ ...goalsQuery, enabled: open });
  const { data: holdings = [] } = useQuery({ ...holdingsQuery, enabled: open });
  const { data: plans = [] } = useQuery({ ...plannedQuery(date.slice(0, 7)), enabled: open && Boolean(date) });
  const accounts = useMemo(() => transferAccounts(goals, holdings), [goals, holdings]);
  const source = accounts.find((account) => account.key === sourceKey);
  const candidates = useMemo(() => stockPaymentCandidates(plans, category, date.slice(0, 7)), [plans, category, date]);
  useEffect(() => { setPlanId(candidates.length === 1 ? candidates[0]?.id ?? "none" : "none"); }, [candidates]);
  useEffect(() => { if (!source) return; const value = stockPurchaseDebit(toNum(qty), toNum(avg), source.currency, rates); setDebit(value == null ? "" : amountText(value)); }, [source, qty, avg, rates]);

  useEffect(() => {
    if (!open) return;
    setTicker(editing?.ticker ?? "");
    setQty(amountText(editing?.quantity));
    setAvg(amountText(editing?.avg_price));
    setMode(editing ? "existing" : "purchase");
    setSourceKey(""); setDebit(""); setCategory("Другое"); setPlanId("none");
    const now = new Date(); setDate(`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`);
  }, [open, editing]);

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
        if (!source || source.kind === "kid") throw new FormError("Выберите, откуда списать деньги");
        if (parseTransferAmount(debit, source.currency, source.balance) == null) throw new FormError("Проверьте сумму списания и остаток счёта");
        if (!date) throw new FormError("Укажите дату покупки");
        if (candidates.length > 1 && planId === "none") throw new FormError("Выберите, какую обязательную трату оплатить");
      }
      const { quotes, error } = await getMoexQuotes({ data: { tickers: [t] } });
      if (error) throw new FormError(error);
      const quote = quotes[t];
      if (!quote) throw new FormError(`Не нашла ${t} на Мосбирже`);
      if (!editing && mode === "purchase" && source && source.kind !== "kid" && a != null) {
        const value = parseTransferAmount(debit, source.currency, source.balance);
        if (value == null) throw new FormError("На счёте недостаточно денег");
        try { await purchaseStock({ ticker: t, name: quote.name, quantity: q, price: a, sourceKind: source.kind, sourceId: source.id, debit: value, category, date, ...(planId !== "none" ? { plannedId: planId } : {}) }); }
        catch (error) { const message = typeof error === "object" && error != null && "message" in error ? String(error.message) : ""; throw new FormError(message.includes("NOT_ENOUGH") ? "На счёте недостаточно денег" : message.includes("ALREADY_PAID") ? "Эта обязательная трата уже оплачена" : "Не удалось записать покупку — деньги не списаны"); }
      } else await saveStock({ ticker: t, name: quote.name, quantity: q, avg_price: a }, editing?.id);
    },
    editing ? "Акции обновлены" : "Акции добавлены",
    () => { for (const key of ["holdings", "goals", "transactions", "planned", "analytics"]) void qc.invalidateQueries({ queryKey: [key] }); close(); },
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
        <div className="grid min-w-0 gap-2"><Label htmlFor="stock-source">Откуда списать деньги</Label><Select value={sourceKey} onValueChange={setSourceKey}><SelectTrigger id="stock-source"><SelectValue placeholder="Выберите счёт или копилку" /></SelectTrigger><SelectContent>{accounts.map((account) => <SelectItem key={account.key} value={account.key}>{account.section} · {account.name} — {formatMoney(account.balance, account.currency)}</SelectItem>)}</SelectContent></Select>{accounts.length === 0 && <p className="text-sm text-muted-foreground">Добавьте счёт в сбережения или создайте копилку.</p>}</div>
        {source && <AmountField id="stock-debit" label="Списать со счёта" value={debit} onChange={setDebit} currency={source.currency} size="md" />}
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
