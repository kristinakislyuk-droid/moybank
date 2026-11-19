import { useEffect, useState } from "react";
import { AmountField } from "@/components/budget/AmountField";
import { FormDrawer } from "@/components/budget/FormDrawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { removeRow, saveGoal, setGoalSaved, type Goal } from "@/lib/data";
import { formatMoney, parseAmount, type Currency } from "@/lib/finance";
import { amountText, FormError, useFormMutation } from "./mutations";
import { Segmented } from "@/components/budget/FormDrawer";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: Goal | null;
  defaultCurrency: Currency;
}

export function GoalForm({ open, onOpenChange, editing, defaultCurrency }: Props) {
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [saved, setSaved] = useState("");
  const [currency, setCurrency] = useState<Currency>(defaultCurrency);
  const [deadline, setDeadline] = useState("");

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? "");
    setTarget(amountText(editing?.target_amount));
    setSaved(editing ? amountText(editing.saved_amount) : "");
    setCurrency(editing?.currency ?? defaultCurrency);
    setDeadline(editing?.deadline ?? "");
  }, [open, editing, defaultCurrency]);

  const close = () => onOpenChange(false);
  const save = useFormMutation(
    "goals",
    async () => {
      if (!name.trim()) throw new FormError("Назовите копилку");
      const t = parseAmount(target, currency);
      if (t == null) throw new FormError("Укажите цель больше нуля");
      const s = saved.trim() ? parseAmount(saved, currency) : 0;
      if (s == null && saved.trim() !== "0") throw new FormError("Проверьте сумму «Уже накоплено»");
      await saveGoal(
        { name: name.trim(), target_amount: t, saved_amount: s ?? 0, currency, deadline: deadline || null },
        editing?.id,
      );
    },
    editing ? "Копилка обновлена" : "Копилка создана",
    close,
  );
  const del = useFormMutation("goals", () => removeRow("savings_goals", editing!.id), "Копилка удалена", close);

  return (
    <FormDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Копилка" : "Новая копилка"}
      onSubmit={() => save.mutate()}
      saving={save.isPending}
      onDelete={editing ? () => del.mutate() : undefined}
      deleting={del.isPending}
    >
      <div className="grid min-w-0 grid-cols-1 gap-2">
        <Label htmlFor="goal-name">На что копим</Label>
        <Input id="goal-name" className="h-12 rounded-xl bg-card" placeholder="Отпуск у моря" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
      </div>
      <AmountField id="goal-target" label="Цель" value={target} onChange={setTarget} currency={currency} onCurrency={setCurrency} />
      <div className="grid grid-cols-2 gap-3">
        <AmountField id="goal-saved" label="Уже накоплено" value={saved} onChange={setSaved} currency={currency} size="md" placeholder="0" />
        <div className="grid min-w-0 grid-cols-1 gap-2">
          <Label htmlFor="goal-deadline">Срок</Label>
          <Input id="goal-deadline" type="date" className="h-[50px] rounded-2xl bg-card" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        </div>
      </div>
    </FormDrawer>
  );
}

export function GoalTopUp({ goal, onOpenChange }: { goal: Goal | null; onOpenChange: (o: boolean) => void }) {
  const [mode, setMode] = useState<"add" | "take">("add");
  const [amount, setAmount] = useState("");

  useEffect(() => {
    if (goal) {
      setMode("add");
      setAmount("");
    }
  }, [goal]);

  const close = () => onOpenChange(false);
  const save = useFormMutation(
    "goals",
    async () => {
      if (!goal) return;
      const v = parseAmount(amount, goal.currency);
      if (v == null) throw new FormError("Введите сумму больше нуля");
      const next = mode === "add" ? goal.saved_amount + v : goal.saved_amount - v;
      if (next < 0) throw new FormError("В копилке нет столько денег");
      await setGoalSaved(goal.id, Math.round(next * 1e8) / 1e8);
    },
    mode === "add" ? "Копилка пополнена" : "Деньги сняты",
    close,
  );

  return (
    <FormDrawer
      open={goal != null}
      onOpenChange={onOpenChange}
      title={goal ? goal.name : ""}
      onSubmit={() => save.mutate()}
      saving={save.isPending}
      submitLabel={mode === "add" ? "Пополнить" : "Снять"}
    >
      {goal && (
        <>
          <p className="-mt-3 text-sm text-muted-foreground">
            Сейчас: {formatMoney(goal.saved_amount, goal.currency)} из {formatMoney(goal.target_amount, goal.currency)}
          </p>
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { value: "add", label: "Пополнить", activeClass: "bg-income text-primary-foreground" },
              { value: "take", label: "Снять", activeClass: "bg-expense text-primary-foreground" },
            ]}
          />
          <AmountField id="topup" label="Сумма" value={amount} onChange={setAmount} currency={goal.currency} />
        </>
      )}
    </FormDrawer>
  );
}
