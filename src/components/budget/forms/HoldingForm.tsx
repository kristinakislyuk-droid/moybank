import { useEffect, useState } from "react";
import { AmountField } from "@/components/budget/AmountField";
import { InvestmentIncome } from "@/components/budget/InvestmentIncome";
import { FormDrawer } from "@/components/budget/FormDrawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { removeRow, saveHolding, type Holding } from "@/lib/data";
import { parseAmount, type Currency, type YieldPeriod } from "@/lib/finance";
import { amountText, FormError, useFormMutation } from "./mutations";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  kind: Holding["kind"];
  editing: Holding | null;
  defaultCurrency: Currency;
}

export function HoldingForm({ open, onOpenChange, kind, editing, defaultCurrency }: Props) {
  const isInvestment = kind === "investment";
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [invested, setInvested] = useState("");
  const [currency, setCurrency] = useState<Currency>(defaultCurrency);
  const [note, setNote] = useState("");
  const [yieldMode, setYieldMode] = useState("none");
  const [pct, setPct] = useState("");
  const [payout, setPayout] = useState("");
  const [period, setPeriod] = useState<YieldPeriod>("once");
  const [periods, setPeriods] = useState("1");
  const [received, setReceived] = useState("");

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? "");
    setAmount(amountText(editing?.amount));
    setInvested(amountText(editing?.invested));
    setCurrency(editing?.currency ?? defaultCurrency);
    setNote(editing?.note ?? "");
    setYieldMode(editing?.payout_amount != null ? "fixed" : editing?.interest_pct != null ? "percent" : "none");
    setPct(amountText(editing?.interest_pct));
    setPayout(amountText(editing?.payout_amount));
    setPeriod(editing?.yield_period ?? "once");
    setPeriods(String(editing?.yield_periods ?? 1));
    setReceived(amountText(editing?.received_income));
  }, [open, editing, defaultCurrency]);

  const close = () => onOpenChange(false);
  const save = useFormMutation(
    "holdings",
    async () => {
      if (!name.trim()) throw new FormError("Введите название");
      const a = amount.trim() === "0" ? 0 : parseAmount(amount, currency);
      if (a == null) throw new FormError("Укажите сумму");
      let inv: number | null = null;
      if (isInvestment && invested.trim()) {
        inv = parseAmount(invested, currency);
        if (inv == null) throw new FormError("Проверьте сумму «Вложено»");
      }
      const hasYield = isInvestment && yieldMode !== "none";
      const rate = hasYield && yieldMode === "percent" ? parseAmount(pct, "BTC") : null;
      const fixed = hasYield && yieldMode === "fixed" ? parseAmount(payout, currency) : null;
      const count = period === "once" ? 1 : Number(periods.replace(",", "."));
      const paid = !received.trim() || Number(received.replace(",", ".")) === 0 ? 0 : parseAmount(received, currency);
      if (hasYield && yieldMode === "percent" && (rate == null || inv == null)) throw new FormError("Укажите вложенную сумму и процент");
      if (hasYield && yieldMode === "fixed" && fixed == null) throw new FormError("Укажите сумму выплаты");
      if (hasYield && (!Number.isFinite(count) || count < 0)) throw new FormError("Проверьте число периодов");
      if (hasYield && paid == null) throw new FormError("Проверьте полученный доход");
      await saveHolding(
        { kind, name: name.trim(), amount: a, invested: inv, currency, note: note.trim() || null, interest_pct: rate, payout_amount: fixed, yield_period: period, yield_periods: hasYield ? count : 1, received_income: hasYield ? paid ?? 0 : 0 },
        editing?.id,
      );
    },
    editing ? "Сохранено" : "Добавлено",
    close,
  );
  const del = useFormMutation("holdings", async () => { if (editing) await removeRow("holdings", editing.id); }, "Удалено", close);

  return (
    <FormDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={isInvestment ? (editing ? "Инвестиция" : "Новая инвестиция") : editing ? "Сбережения" : "Новые сбережения"}
      onSubmit={() => save.mutate()}
      saving={save.isPending}
      onDelete={editing ? () => del.mutate() : undefined}
      deleting={del.isPending}
    >
      <div className="grid min-w-0 grid-cols-1 gap-2">
        <Label htmlFor="h-name">Название</Label>
        <Input
          id="h-name"
          className="h-12 rounded-xl bg-card"
          placeholder={isInvestment ? "Биткоин на бирже" : "Депозит в банке"}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
        />
      </div>
      <AmountField
        id="h-amount"
        label={isInvestment ? "Стоит сейчас" : "Сумма"}
        value={amount}
        onChange={setAmount}
        currency={currency}
        onCurrency={setCurrency}
      />
      {isInvestment && (
        <AmountField id="h-invested" label="Сколько вложено (необязательно)" value={invested} onChange={setInvested} currency={currency} size="md" />
      )}
      {isInvestment && <>
        <div className="grid min-w-0 gap-2">
          <Label htmlFor="h-yield">Доходность</Label>
          <Select value={yieldMode} onValueChange={setYieldMode}>
            <SelectTrigger id="h-yield"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="none">Без начисления дохода</SelectItem><SelectItem value="percent">Процент от вложенной суммы</SelectItem><SelectItem value="fixed">Фиксированная выплата · аренда</SelectItem></SelectContent>
          </Select>
        </div>
        {yieldMode !== "none" && <>
          {yieldMode === "percent" ? <div className="grid min-w-0 gap-2"><Label htmlFor="h-pct">Процент за период, %</Label><Input id="h-pct" inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value.replace(/[^\d.,]/g, ""))} placeholder="10" /></div> : <AmountField id="h-payout" label="Выплата за период" value={payout} onChange={setPayout} currency={currency} size="md" />}
          <div className="grid min-w-0 gap-2"><Label htmlFor="h-period">Период начисления</Label><Select value={period} onValueChange={(v) => { if (v === "once" || v === "month" || v === "year") setPeriod(v); }}><SelectTrigger id="h-period"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="once">Разово</SelectItem><SelectItem value="month">Каждый месяц</SelectItem><SelectItem value="year">Каждый год</SelectItem></SelectContent></Select></div>
          {period !== "once" && <div className="grid min-w-0 gap-2"><Label htmlFor="h-periods">{period === "month" ? "Количество месяцев к начислению" : "Количество лет к начислению"}</Label><Input id="h-periods" inputMode="decimal" value={periods} onChange={(e) => setPeriods(e.target.value.replace(/[^\d.,]/g, ""))} /></div>}
          <AmountField id="h-received" label="Уже получено дохода" value={received} onChange={setReceived} currency={currency} size="md" placeholder="0" />
          <InvestmentIncome value={{ invested: parseAmount(invested, currency), interest_pct: yieldMode === "percent" ? parseAmount(pct, "BTC") : null, payout_amount: yieldMode === "fixed" ? parseAmount(payout, currency) : null, yield_period: period, yield_periods: Number(periods.replace(",", ".")) || 0, received_income: parseAmount(received, currency) ?? 0, currency }} />
        </>}
      </>}
      <div className="grid min-w-0 grid-cols-1 gap-2">
        <Label htmlFor="h-note">Заметка</Label>
        <Input id="h-note" className="h-11 rounded-xl bg-card" placeholder="Необязательно" value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} />
      </div>
    </FormDrawer>
  );
}
