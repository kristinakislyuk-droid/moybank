import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ClipboardList, CopyPlus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { AmountField } from "@/components/budget/AmountField";
import { CategoryPicker } from "@/components/budget/CategoryPicker";
import { FormDrawer } from "@/components/budget/FormDrawer";
import { amountText, FormError, useFormMutation } from "@/components/budget/forms/mutations";
import { EmptyHint, Section } from "@/components/budget/Section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCategories } from "@/hooks/use-categories";
import { useEditor } from "@/hooks/use-editor";
import { copyPlanned, plannedQuery, removeRow, savePlanned, togglePlannedPaid, type PlannedPayment } from "@/lib/data";
import { formatMoney, parseAmount, planSummary, shiftMonth, type Currency, type Rates } from "@/lib/finance";
import { cn } from "@/lib/utils";

/** «План на месяц»: mandatory payments with a tick when paid (the tick records the expense). */
export function MonthPlan({ month, currency, rates }: { month: string; currency: Currency; rates: Rates | null }) {
  const { data: items = [] } = useQuery(plannedQuery(month));
  const prevMonth = shiftMonth(month, -1);
  const { data: prev = [] } = useQuery({ ...plannedQuery(prevMonth), enabled: items.length === 0 });
  const editor = useEditor<PlannedPayment>();
  const { iconFor } = useCategories();
  const qc = useQueryClient();

  const summary = useMemo(() => (rates ? planSummary(items, currency, rates) : null), [items, currency, rates]);

  const toggle = useMutation({
    mutationFn: togglePlannedPaid,
    onSuccess: (_d, p) => {
      void qc.invalidateQueries({ queryKey: ["planned"] });
      void qc.invalidateQueries({ queryKey: ["transactions"] });
      toast.success(p.is_paid ? "Оплата отменена" : "Оплачено — записано в расходы");
    },
    onError: () => toast.error("Не удалось сохранить"),
  });
  const copy = useMutation({
    mutationFn: () => copyPlanned(prev, month),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["planned"] });
      toast.success("Платежи перенесены");
    },
    onError: () => toast.error("Не удалось перенести"),
  });

  return (
    <Section title="План на месяц" onAdd={editor.openNew}>
      {items.length === 0 ? (
        <EmptyHint
          text="Запишите обязательные платежи этого месяца — коммуналку, кредит, садик — чтобы заранее видеть, сколько денег уже занято."
          action={
            prev.length > 0 ? (
              <Button size="sm" variant="secondary" onClick={() => copy.mutate()} disabled={copy.isPending}>
                <CopyPlus /> Перенести из прошлого месяца ({prev.length})
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="overflow-hidden rounded-3xl border bg-card shadow-card">
          {summary && (
            <div className="grid grid-cols-3 gap-2 border-b bg-secondary/60 p-3 text-center">
              <div>
                <p className="text-[11px] text-muted-foreground">Нужно заплатить</p>
                <p className="min-w-0 whitespace-normal [overflow-wrap:anywhere] text-sm font-semibold">{formatMoney(summary.planned, currency)}</p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Оплачено</p>
                <p className="min-w-0 whitespace-normal [overflow-wrap:anywhere] text-sm font-semibold text-income">{formatMoney(summary.paid, currency)}</p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Осталось</p>
                <p className="min-w-0 whitespace-normal [overflow-wrap:anywhere] text-sm font-semibold text-expense">{formatMoney(summary.left, currency)}</p>
              </div>
            </div>
          )}
          <ul>
            {items.map((p) => {
              const Icon = iconFor(p.category);
              return (
                <li key={p.id} className="flex items-center gap-3 border-b px-4 py-3 last:border-b-0">
                  <button
                    type="button"
                    aria-label={p.is_paid ? "Отменить оплату" : "Отметить оплаченным"}
                    aria-pressed={p.is_paid}
                    disabled={toggle.isPending}
                    onClick={() => toggle.mutate(p)}
                    className={cn(
                      "grid size-7 shrink-0 place-items-center rounded-full border-2 transition-colors",
                      p.is_paid ? "border-income bg-income text-primary-foreground" : "border-input",
                    )}
                  >
                    {p.is_paid && <Check className="size-4" />}
                  </button>
                  <button type="button" onClick={() => editor.openEdit(p)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                    <Icon className="size-4 shrink-0 text-muted-foreground" />
                    <span className={cn("min-w-0 whitespace-normal [overflow-wrap:anywhere] font-medium", p.is_paid && "text-muted-foreground line-through")}>{p.title}</span>
                  </button>
                  <span className={cn("font-semibold", p.is_paid && "text-muted-foreground")}>{formatMoney(p.amount, p.currency)}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <PlannedForm open={editor.open} onOpenChange={editor.setOpen} editing={editor.editing} month={month} defaultCurrency={currency} />
    </Section>
  );
}

function PlannedForm({
  open,
  onOpenChange,
  editing,
  month,
  defaultCurrency,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: PlannedPayment | null;
  month: string;
  defaultCurrency: Currency;
}) {
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<Currency>(defaultCurrency === "BTC" ? "BYN" : defaultCurrency);
  const [category, setCategory] = useState("Жильё");

  useEffect(() => {
    if (!open) return;
    setTitle(editing?.title ?? "");
    setAmount(amountText(editing?.amount));
    setCurrency(editing?.currency ?? (defaultCurrency === "BTC" ? "BYN" : defaultCurrency));
    setCategory(editing?.category ?? "Жильё");
  }, [open, editing, defaultCurrency]);

  const close = () => onOpenChange(false);
  const save = useFormMutation(
    "planned",
    async () => {
      if (!title.trim()) throw new FormError("За что платим?");
      const a = parseAmount(amount, currency);
      if (a == null) throw new FormError("Введите сумму больше нуля");
      await savePlanned({ month: editing?.month ?? month, title: title.trim(), amount: a, currency, category }, editing?.id);
    },
    editing ? "Сохранено" : "Платёж добавлен в план",
    close,
  );
  const del = useFormMutation("planned", () => removeRow("planned_payments", editing!.id), "Убрано из плана", close);

  return (
    <FormDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Платёж" : "Обязательный платёж"}
      onSubmit={() => save.mutate()}
      saving={save.isPending}
      onDelete={editing ? () => del.mutate() : undefined}
      deleting={del.isPending}
    >
      <div className="grid min-w-0 grid-cols-1 gap-2">
        <Label htmlFor="p-title">За что</Label>
        <Input id="p-title" className="h-12 rounded-xl bg-card" placeholder="Коммуналка" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} />
      </div>
      <AmountField id="p-amount" label="Сколько" value={amount} onChange={setAmount} currency={currency} onCurrency={setCurrency} />
      <CategoryPicker kind="expense" value={category} onChange={setCategory} />
      {editing?.is_paid && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <ClipboardList className="size-3.5" /> Уже оплачено — изменения не затронут записанный расход.
        </p>
      )}
    </FormDrawer>
  );
}
