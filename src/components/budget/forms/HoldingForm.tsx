import { useEffect, useState } from "react";
import { AmountField } from "@/components/budget/AmountField";
import { FormDrawer } from "@/components/budget/FormDrawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { removeRow, saveHolding, type Holding } from "@/lib/data";
import { parseAmount, type Currency } from "@/lib/finance";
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

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? "");
    setAmount(amountText(editing?.amount));
    setInvested(amountText(editing?.invested));
    setCurrency(editing?.currency ?? defaultCurrency);
    setNote(editing?.note ?? "");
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
      await saveHolding(
        { kind, name: name.trim(), amount: a, invested: inv, currency, note: note.trim() || null },
        editing?.id,
      );
    },
    editing ? "Сохранено" : "Добавлено",
    close,
  );
  const del = useFormMutation("holdings", () => removeRow("holdings", editing!.id), "Удалено", close);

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
      <div className="grid min-w-0 grid-cols-1 gap-2">
        <Label htmlFor="h-note">Заметка</Label>
        <Input id="h-note" className="h-11 rounded-xl bg-card" placeholder="Необязательно" value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} />
      </div>
    </FormDrawer>
  );
}
