import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AmountField } from "@/components/budget/AmountField";
import { CategoryPicker } from "@/components/budget/CategoryPicker";
import { FormDrawer } from "@/components/budget/FormDrawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { removeRow, saveKidExpense, type KidCapitalEntry } from "@/lib/data";
import { formatMoney, kidCapital, parseAmount, type Currency } from "@/lib/finance";

export function KidExpenseForm({ open, onOpenChange, editing, entries }: { open: boolean; onOpenChange: (open: boolean) => void; editing: KidCapitalEntry | null; entries: KidCapitalEntry[] }) {
  const qc = useQueryClient();
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<Currency>("BYN");
  const [category, setCategory] = useState("Одежда");
  const [note, setNote] = useState("");
  const [date, setDate] = useState("");
  useEffect(() => {
    if (!open) return;
    const now = new Date();
    setAmount(editing ? String(Math.abs(editing.amount)).replace(".", ",") : "");
    setCurrency(editing?.currency ?? "BYN");
    setCategory(editing?.category ?? "Одежда");
    setNote(editing?.note ?? "");
    setDate(editing?.occurred_on ?? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`);
  }, [open, editing]);
  const capital = kidCapital(entries.filter((entry) => entry.id !== editing?.id));
  const available = capital.notConverted.find((entry) => entry.currency === currency)?.amount ?? 0;
  const balance = available + (currency === "USD" ? capital.usd : 0);
  const done = async () => { await qc.invalidateQueries({ queryKey: ["kid"] }); onOpenChange(false); };
  const save = useMutation({
    mutationFn: async () => {
      const value = parseAmount(amount, currency);
      if (value == null || value > balance) throw new Error("NOT_ENOUGH");
      if (!note.trim() || !date) throw new Error("DETAILS");
      await saveKidExpense({ amount: value, currency, category, note: note.trim(), date }, editing?.id);
    },
    onSuccess: async () => { toast.success("Покупка записана, капитал Мишки уменьшен"); await done(); },
    onError: (error) => toast.error(error instanceof Error && error.message === "DETAILS" ? "Укажите покупку и дату" : "Проверьте сумму: у Мишки должно хватать денег в этой валюте"),
  });
  const remove = useMutation({ mutationFn: async () => { if (editing) await removeRow("kid_capital", editing.id); }, onSuccess: done, onError: () => toast.error("Не удалось удалить расход") });
  return (
    <FormDrawer open={open} onOpenChange={onOpenChange} title="Расход Мишки" onSubmit={() => save.mutate()} saving={save.isPending} submitLabel="Записать расход" onDelete={editing ? () => remove.mutate() : undefined} deleting={remove.isPending}>
      <p className="text-sm text-muted-foreground">Доступно: {formatMoney(balance, currency)}</p>
      <AmountField id="kid-expense-amount" label="Сумма покупки" value={amount} onChange={setAmount} currency={currency} onCurrency={setCurrency} />
      <div className="grid gap-2"><Label htmlFor="kid-purchase">Что купили</Label><Input id="kid-purchase" value={note} onChange={(event) => setNote(event.target.value)} maxLength={120} placeholder="Ботинки Мишке" /></div>
      <CategoryPicker kind="expense" value={category} onChange={setCategory} />
      <div className="grid gap-2"><Label htmlFor="kid-expense-date">Дата покупки</Label><Input id="kid-expense-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></div>
    </FormDrawer>
  );
}