import { useEffect, useState } from "react";
import { AmountField } from "@/components/budget/AmountField";
import { FormDrawer } from "@/components/budget/FormDrawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Stock } from "@/lib/data";
import { deleteDividend, saveDividend, type StockDividend } from "@/lib/dividends";
import { dividendExpectedPayment, parseAmount, parseDividendNumber } from "@/lib/finance";
import { amountText, FormError, useFormMutation } from "./mutations";

export function DividendForm({ open, onOpenChange, stock, editing }: { open: boolean; onOpenChange: (open: boolean) => void; stock: Stock | null; editing: StockDividend | null }) {
  const [quantity, setQuantity] = useState("");
  const [perShare, setPerShare] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const ticker = editing?.ticker ?? stock?.ticker;
  useEffect(() => {
    if (!open) return;
    const now = new Date();
    setQuantity(amountText(editing?.quantity ?? stock?.quantity));
    setPerShare(amountText(editing?.per_share));
    setAmount(amountText(editing?.amount));
    setDate(editing?.paid_on ?? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`);
    setNote(editing?.note ?? "");
  }, [open, editing, stock]);

  function suggest(q: string, per: string) {
    const qty = parseDividendNumber(q);
    const price = parseDividendNumber(per);
    const total = qty != null && price != null ? dividendExpectedPayment(qty, price) : null;
    setAmount(amountText(total));
  }
  const close = () => onOpenChange(false);
  const save = useFormMutation("dividends", async () => {
    const qty = parseDividendNumber(quantity);
    const price = parseDividendNumber(perShare);
    const actual = parseAmount(amount, "RUB");
    if (!ticker || qty == null || price == null || actual == null) throw new FormError("Проверьте количество акций и суммы выплаты");
    if (!date) throw new FormError("Укажите дату выплаты");
    await saveDividend({ ticker, stock_name: editing?.stock_name ?? stock?.name ?? null, quantity: qty, per_share: price, amount: actual, paid_on: date, note: note.trim() || null }, editing?.id);
  }, "Дивиденды сохранены", close);
  const remove = useFormMutation("dividends", async () => { if (editing) await deleteDividend(editing.id); }, "Выплата перемещена в корзину", close);

  return <FormDrawer open={open} onOpenChange={onOpenChange} title={`Дивиденды · ${ticker ?? "Акции"}`} onSubmit={() => save.mutate()} saving={save.isPending} onDelete={editing ? () => remove.mutate() : undefined} deleting={remove.isPending}>
    <div className="grid min-w-0 gap-2"><Label htmlFor="dividend-date">Дата выплаты</Label><Input id="dividend-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
    <div className="grid min-w-0 gap-2"><Label htmlFor="dividend-quantity">Акций на дату выплаты, шт.</Label><Input id="dividend-quantity" inputMode="decimal" value={quantity} onChange={(e) => { setQuantity(e.target.value); suggest(e.target.value, perShare); }} /></div>
    <div className="grid min-w-0 gap-2"><Label htmlFor="dividend-per-share">Дивиденд на одну акцию, ₽</Label><Input id="dividend-per-share" inputMode="decimal" value={perShare} onChange={(e) => { setPerShare(e.target.value); suggest(quantity, e.target.value); }} /></div>
    <AmountField id="dividend-amount" label="Фактически получила" currency="RUB" value={amount} onChange={setAmount} />
    <div className="grid min-w-0 gap-2"><Label htmlFor="dividend-note">Комментарий</Label><Input id="dividend-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></div>
  </FormDrawer>;
}