import { useEffect, useState } from "react";
import { AmountField } from "@/components/budget/AmountField";
import { FormDrawer, Segmented } from "@/components/budget/FormDrawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { removeRow, saveDebt, type Debt, type DebtDirection } from "@/lib/data";
import { parseAmount, type Currency } from "@/lib/finance";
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

  useEffect(() => {
    if (!open) return;
    setDirection(editing?.direction ?? defaultDirection);
    setPerson(editing?.person ?? "");
    setAmount(amountText(editing?.amount));
    setCurrency(editing?.currency ?? defaultCurrency);
    setDue(editing?.due_date ?? "");
    setNote(editing?.note ?? "");
  }, [open, editing, defaultDirection, defaultCurrency]);

  const close = () => onOpenChange(false);
  const save = useFormMutation(
    "debts",
    async () => {
      if (!person.trim()) throw new FormError("Укажите, кто");
      const a = parseAmount(amount, currency);
      if (a == null) throw new FormError("Введите сумму больше нуля");
      await saveDebt(
        { direction, person: person.trim(), amount: a, currency, due_date: due || null, note: note.trim() || null },
        editing?.id,
      );
    },
    editing ? "Долг обновлён" : "Долг записан",
    close,
  );
  const del = useFormMutation("debts", () => removeRow("debts", editing!.id), "Долг удалён", close);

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
          { value: "i_owe", label: "Я должен", activeClass: "bg-expense text-primary-foreground" },
        ]}
      />
      <div className="grid min-w-0 grid-cols-1 gap-2">
        <Label htmlFor="d-person">{direction === "i_owe" ? "Кому" : "Кто"}</Label>
        <Input id="d-person" className="h-12 rounded-xl bg-card" placeholder="Саша" value={person} onChange={(e) => setPerson(e.target.value)} maxLength={60} />
      </div>
      <AmountField id="d-amount" label="Сумма" value={amount} onChange={setAmount} currency={currency} onCurrency={setCurrency} />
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
