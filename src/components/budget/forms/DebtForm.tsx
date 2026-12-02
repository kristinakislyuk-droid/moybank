import { useEffect, useState } from "react";
import { AmountField } from "@/components/budget/AmountField";
import { FormDrawer, Segmented } from "@/components/budget/FormDrawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { removeRow, saveDebt, type Debt, type DebtDirection } from "@/lib/data";
import { debtTotal, formatMoney, parseAmount, validDebtDates, type Currency } from "@/lib/finance";
import { amountText, FormError, useFormMutation } from "./mutations";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: Debt | null;
  defaultDirection: DebtDirection;
  defaultCurrency: Currency;
}

export function DebtForm({ open, onOpenChange, editing, defaultDirection, defaultCurrency }: Props) {
  const [direction, setDirection] = useState<DebtDirection>(defaultDirection);
  const [person, setPerson] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<Currency>(defaultCurrency);
  const [due, setDue] = useState("");
  const [note, setNote] = useState("");
  const [pct, setPct] = useState("");
  const [issued, setIssued] = useState("");
  const [returned, setReturned] = useState("");

  useEffect(() => {
    if (!open) return;
    setDirection(editing?.direction ?? defaultDirection);
    setPerson(editing?.person ?? "");
    setAmount(amountText(editing?.amount));
    setCurrency(editing?.currency ?? defaultCurrency);
    setDue(editing?.due_date ?? "");
    setIssued(editing?.issued_on ?? "");
    setReturned(editing?.returned_on ?? "");
    setNote(editing?.note ?? "");
    setPct(editing?.interest_pct != null ? String(editing.interest_pct).replace(".", ",") : "");
  }, [open, editing, defaultDirection, defaultCurrency]);

  const close = () => onOpenChange(false);
  const save = useFormMutation(
    "debts",
    async () => {
      if (!person.trim()) throw new FormError("Укажите, кто");
      const a = parseAmount(amount, currency);
      if (a == null) throw new FormError("Введите сумму больше нуля");
      let interest: number | null = null;
      if (pct.trim()) {
        interest = Number(pct.replace(",", ".").replace(/\s/g, ""));
        if (!Number.isFinite(interest) || interest < 0 || interest > 1000) throw new FormError("Проверьте проценты");
        if (interest === 0) interest = null;
      }
      if (!validDebtDates(issued, returned)) throw new FormError("Дата возврата не может быть раньше выдачи");
      await saveDebt(
        { direction, person: person.trim(), amount: a, currency, due_date: due || null, note: note.trim() || null, interest_pct: interest, issued_on: issued || null, returned_on: returned || null, is_settled: Boolean(returned) || Boolean(editing?.is_settled) },
        editing?.id,
      );
    },
    editing ? "Долг обновлён" : "Долг записан",
    close,
  );
  const del = useFormMutation("debts", async () => { if (editing) await removeRow("debts", editing.id); }, "Долг удалён", close);

  return (
    <FormDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Долг" : "Новый долг"}
      onSubmit={() => save.mutate()}
      saving={save.isPending}
      onDelete={editing ? () => del.mutate() : undefined}
      deleting={del.isPending}
    >
      <Segmented
        value={direction}
        onChange={setDirection}
        options={[
          { value: "owed_to_me", label: "Мне должны", activeClass: "bg-income text-primary-foreground" },
          { value: "i_owe", label: "Я должна", activeClass: "bg-expense text-primary-foreground" },
        ]}
      />
      <div className="grid min-w-0 grid-cols-1 gap-2">
        <Label htmlFor="d-person">{direction === "i_owe" ? "Кому" : "Кто"}</Label>
        <Input id="d-person" className="h-12 rounded-xl bg-card" placeholder="Саша" value={person} onChange={(e) => setPerson(e.target.value)} maxLength={60} />
      </div>
      <AmountField id="d-amount" label="Сумма" value={amount} onChange={setAmount} currency={currency} onCurrency={setCurrency} />
      <div className="grid min-w-0 grid-cols-1 gap-2">
        <Label htmlFor="d-pct">Под какой процент</Label>
        <div className="flex items-center gap-2 rounded-xl border bg-card px-3">
          <input
            id="d-pct"
            inputMode="decimal"
            autoComplete="off"
            placeholder="Без процентов"
            className="h-12 w-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground/60"
            value={pct}
            onChange={(e) => setPct(e.target.value.replace(/[^\d.,]/g, ""))}
          />
          <span className="text-muted-foreground">%</span>
        </div>
        {(() => {
          const a = parseAmount(amount, currency);
          const p = Number(pct.replace(",", "."));
          if (a == null || !pct.trim() || !Number.isFinite(p) || p <= 0) return null;
          return (
            <p className="text-sm">
              Вернуть всего: <span className="font-semibold">{formatMoney(debtTotal(a, p), currency)}</span>
              <span className="text-muted-foreground"> (проценты {formatMoney(debtTotal(a, p) - a, currency)})</span>
            </p>
          );
        })()}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="grid min-w-0 gap-2">
          <Label htmlFor="d-issued">Дата выдачи</Label>
          <Input id="d-issued" type="date" className="h-11 rounded-xl bg-card" value={issued} onChange={(e) => setIssued(e.target.value)} />
        </div>
        <div className="grid min-w-0 gap-2">
          <Label htmlFor="d-returned">Дата возврата</Label>
          <Input id="d-returned" type="date" className="h-11 rounded-xl bg-card" value={returned} onChange={(e) => setReturned(e.target.value)} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="grid min-w-0 grid-cols-1 gap-2">
          <Label htmlFor="d-due">Вернуть до</Label>
          <Input id="d-due" type="date" className="h-11 rounded-xl bg-card" value={due} onChange={(e) => setDue(e.target.value)} />
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-2">
          <Label htmlFor="d-note">Заметка</Label>
          <Input id="d-note" className="h-11 rounded-xl bg-card" placeholder="Необязательно" value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} />
        </div>
      </div>
    </FormDrawer>
  );
}
