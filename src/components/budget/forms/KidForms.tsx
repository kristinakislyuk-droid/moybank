import { useEffect, useState } from "react";
import { AmountField } from "@/components/budget/AmountField";
import { FormDrawer } from "@/components/budget/FormDrawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { removeRow, saveKidEntry, setKidConverted, type KidCapitalEntry } from "@/lib/data";
import { convert, formatMoney, parseAmount, type Currency, type Rates } from "@/lib/finance";
import { amountText, FormError, useFormMutation } from "./mutations";

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Add or edit a deposit into Mishka's capital. */
export function KidEntryForm({ open, onOpenChange, editing }: { open: boolean; onOpenChange: (o: boolean) => void; editing: KidCapitalEntry | null }) {
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<Currency>("BYN");
  const [date, setDate] = useState(todayIso());
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!open) return;
    setAmount(amountText(editing?.amount));
    setCurrency(editing?.currency ?? "BYN");
    setDate(editing?.occurred_on ?? todayIso());
    setNote(editing?.note ?? "");
  }, [open, editing]);

  const close = () => onOpenChange(false);
  const save = useFormMutation(
    "kid",
    async () => {
      const a = parseAmount(amount, currency);
      if (a == null) throw new FormError("Введите сумму больше нуля");
      await saveKidEntry({ amount: a, currency, occurred_on: date, note: note.trim() || null }, editing?.id);
    },
    editing ? "Сохранено" : "Капитал пополнен",
    close,
  );
  const del = useFormMutation("kid", () => removeRow("kid_capital", editing!.id), "Удалено", close);

  return (
    <FormDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Пополнение" : "Пополнить капитал"}
      onSubmit={() => save.mutate()}
      saving={save.isPending}
      onDelete={editing ? () => del.mutate() : undefined}
      deleting={del.isPending}
    >
      <AmountField id="k-amount" label="Сумма" value={amount} onChange={setAmount} currency={currency} onCurrency={setCurrency} />
      <div className="grid grid-cols-2 gap-3">
        <div className="grid min-w-0 grid-cols-1 gap-2">
          <Label htmlFor="k-date">Дата</Label>
          <Input id="k-date" type="date" className="h-11 rounded-xl bg-card" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-2">
          <Label htmlFor="k-note">Заметка</Label>
          <Input id="k-note" className="h-11 rounded-xl bg-card" placeholder="Подарок от бабушки" value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} />
        </div>
      </div>
    </FormDrawer>
  );
}

/** Mark a deposit as exchanged into dollars (or undo it). */
export function KidConvertForm({ entry, onOpenChange, rates }: { entry: KidCapitalEntry | null; onOpenChange: (o: boolean) => void; rates: Rates | null }) {
  const [usd, setUsd] = useState("");
  const [date, setDate] = useState(todayIso());

  useEffect(() => {
    if (!entry) return;
    if (entry.usd_amount != null) setUsd(amountText(entry.usd_amount));
    else if (rates) setUsd(amountText(Math.round(convert(entry.amount, entry.currency, "USD", rates) * 100) / 100));
    else setUsd("");
    setDate(entry.converted_on ?? todayIso());
  }, [entry, rates]);

  const close = () => onOpenChange(false);
  const save = useFormMutation(
    "kid",
    async () => {
      if (!entry) return;
      const v = parseAmount(usd, "USD");
      if (v == null) throw new FormError("Сколько долларов получилось?");
      await setKidConverted(entry.id, v, date);
    },
    "Отмечено: переведено в доллары",
    close,
  );
  const undo = useFormMutation("kid", () => setKidConverted(entry!.id, null, null), "Отметка о переводе снята", close);

  return (
    <FormDrawer
      open={entry != null}
      onOpenChange={onOpenChange}
      title="Перевести в доллары"
      onSubmit={() => save.mutate()}
      saving={save.isPending}
      submitLabel="Отметить перевод"
      onDelete={entry?.usd_amount != null ? () => undo.mutate() : undefined}
      deleting={undo.isPending}
    >
      {entry && (
        <>
          <p className="-mt-3 text-sm text-muted-foreground">
            {formatMoney(entry.amount, entry.currency)}
            {entry.note ? ` · ${entry.note}` : ""}. Укажите, сколько долларов получилось — по курсу Нацбанка подставлено примерно.
          </p>
          <AmountField id="k-usd" label="Получилось долларов" value={usd} onChange={setUsd} currency="USD" />
          <div className="grid min-w-0 grid-cols-1 gap-2">
            <Label htmlFor="k-conv-date">Дата обмена</Label>
            <Input id="k-conv-date" type="date" className="h-11 rounded-xl bg-card" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </>
      )}
    </FormDrawer>
  );
}
