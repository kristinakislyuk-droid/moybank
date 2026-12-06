import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ClipboardList, CopyPlus, Pencil, Trash2 } from "lucide-react";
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
import { Checkbox } from "@/components/ui/checkbox";
import { useCategories } from "@/hooks/use-categories";
import { useEditor } from "@/hooks/use-editor";
import { copyPlanned, plannedQuery, removeRow, savePlanned, togglePlannedPaid, type PlannedPayment } from "@/lib/data";
import { formatMoney, parseAmount, planSummary, shiftMonth, type Currency, type Rates } from "@/lib/finance";
import { cn } from "@/lib/utils";

/** «План на месяц»: mandatory payments with a tick when paid (the tick records the expense). */
export function MonthPlan({ month, currency, rates }: { month: string; currency: Currency; rates: Rates | null }) {
  const { data: items = [] } = useQuery(plannedQuery(month));
  const prevMonth = shiftMonth(month, -1);
  const { data: prev = [] } = useQuery(plannedQuery(prevMonth));
  const [copyOpen, setCopyOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const editor = useEditor<PlannedPayment>();
  const { iconFor } = useCategories();
  const qc = useQueryClient();
  useEffect(() => { setCopyOpen(false); setSelected([]); }, [month]);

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
    mutationFn: () => copyPlanned(prev, month, selected),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["planned"] });
      toast.success("Платежи перенесены");
      setCopyOpen(false);
      setSelected([]);
    },
    onError: () => toast.error("Не удалось перенести"),
  });
  const remove = useMutation({ mutationFn: (id: string) => removeRow("planned_payments", id), onSuccess: () => { void qc.invalidateQueries({ queryKey: ["planned"] }); void qc.invalidateQueries({ queryKey: ["trash"] }); toast.success("Трата перемещена в корзину"); }, onError: () => toast.error("Не удалось удалить трату") });

  return (
    <Section title="План на месяц" onAdd={editor.openNew}>
      {prev.length > 0 && <Button size="sm" variant="secondary" className="mb-3" onClick={() => { setSelected([]); setCopyOpen(true); }}><CopyPlus /> Выбрать траты из прошлого месяца</Button>}
      {items.length === 0 ? (
        <EmptyHint
          text="Запишите обязательные платежи этого месяца — коммуналку, кредит, садик — чтобы заранее видеть, сколько денег уже занято."
        />
      ) : (
        <div className="overflow-hidden rounded-3xl border bg-card shadow-card">
          {summary && (
            <div className="grid summary-grid gap-2 border-b bg-secondary/60 p-3 text-center">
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
                <li key={p.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-b px-4 py-3 last:border-b-0">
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
                  <span className="row-span-2 flex shrink-0 gap-1"><Button variant="ghost" size="icon" aria-label={`Изменить трату ${p.title}`} onClick={() => editor.openEdit(p)}><Pencil /></Button><Button variant="ghost" size="icon" aria-label={`Удалить трату ${p.title}`} disabled={remove.isPending} onClick={() => remove.mutate(p.id)}><Trash2 /></Button></span>
                  <span className={cn("col-start-2 min-w-0 font-semibold", p.is_paid && "text-muted-foreground")}>{formatMoney(p.amount, p.currency)}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <PlannedForm open={editor.open} onOpenChange={editor.setOpen} editing={editor.editing} month={month} defaultCurrency={currency} />
      <FormDrawer open={copyOpen} onOpenChange={setCopyOpen} title="Траты из прошлого месяца" onSubmit={() => copy.mutate()} saving={copy.isPending} submitDisabled={selected.length === 0} submitLabel={`Перенести выбранные (${selected.length})`}>
        <div className="grid gap-3">{prev.map((payment) => <Label key={payment.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-lg border bg-card p-3"><Checkbox checked={selected.includes(payment.id)} onCheckedChange={(checked) => setSelected((ids) => checked === true ? [...ids, payment.id] : ids.filter((id) => id !== payment.id))} /><span className="grid min-w-0 gap-1"><span>{payment.title}</span><span className="text-sm text-muted-foreground">{formatMoney(payment.amount, payment.currency)}</span></span></Label>)}</div>
      </FormDrawer>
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
  const qc = useQueryClient();
  const save = useFormMutation(
    "planned",
    async () => {
      if (!title.trim()) throw new FormError("За что платим?");
      const a = parseAmount(amount, currency);
      if (a == null) throw new FormError("Введите сумму больше нуля");
      await savePlanned({ month: editing?.month ?? month, title: title.trim(), amount: a, currency, category }, editing?.id);
    },
    editing ? "Сохранено" : "Платёж добавлен в план",
    () => { void qc.invalidateQueries({ queryKey: ["transactions"] }); close(); },
  );
  const del = useFormMutation("planned", async () => { if (editing) await removeRow("planned_payments", editing.id); }, "Перемещено в корзину", close);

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
          <ClipboardList className="size-3.5 shrink-0" /> Изменения суммы обновят и записанный расход.
        </p>
      )}
    </FormDrawer>
  );
}
