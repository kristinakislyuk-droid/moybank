import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Baby, Check, HandCoins, Pencil, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AmountField } from "@/components/budget/AmountField";
import { FormDrawer } from "@/components/budget/FormDrawer";
import { amountText, FormError, useFormMutation } from "@/components/budget/forms/mutations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  clearMark,
  markRecurring,
  removeRow,
  saveRecurring,
  type RecurringItem,
  type RecurringKind,
  type RecurringMark,
} from "@/lib/data";
import { formatMoney, parseAmount, type Currency } from "@/lib/finance";
import { cn } from "@/lib/utils";

const AFFECTED = [["recurring-marks"], ["transactions"], ["debts"], ["kid"]] as const;

/** One monthly payment for a given month: tick «пришло» or «не пришло». */
export function RecurringRow({
  item,
  month,
  monthLabel,
  mark,
  onEdit,
}: {
  item: RecurringItem;
  month: string;
  monthLabel: string;
  mark: RecurringMark | undefined;
  onEdit: () => void;
}) {
  const qc = useQueryClient();
  const isKid = item.kind === "kid";
  const set = useMutation({
    mutationFn: async (status: "paid" | "unpaid" | null) => {
      if (status == null) {
        if (mark) await clearMark(mark);
        return status;
      }
      await markRecurring(item, month, status, item.amount, monthLabel, mark);
      return status;
    },
    onSuccess: (status) => {
      for (const key of AFFECTED) void qc.invalidateQueries({ queryKey: [...key] });
      if (status === "paid") toast.success(isKid ? "Добавлено в капитал Мишки" : "Записано в доходы");
      else if (status === "unpaid") toast.success("Записано в долги «Мне должны»");
      else toast.success("Отметка снята");
    },
    onError: () => toast.error("Не удалось сохранить"),
  });

  const status = mark?.status;
  const Icon = isKid ? Baby : HandCoins;
  const hint = status === "paid"
    ? isKid
      ? "Пришло · в капитале"
      : "Выплачено · в доходах"
    : status === "unpaid"
      ? "Не выплачено · в долгах"
      : "Ждём поступления";

  return (
    <li className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 border-b px-4 py-3 last:border-b-0">
      <span
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-2xl",
          status === "paid" ? "bg-income-soft text-income" : status === "unpaid" ? "bg-expense-soft text-expense" : "bg-secondary text-foreground",
        )}
      >
        <Icon className="size-[18px]" />
      </span>
      <button type="button" onClick={onEdit} className="min-w-0 flex-1 text-left" aria-label={`Изменить: ${item.name}`}>
        <span className="flex items-center gap-1.5 font-semibold">
          <span className="min-w-0 whitespace-normal [overflow-wrap:anywhere]">{item.name}</span>
          <Pencil className="size-3 shrink-0 text-muted-foreground" />
        </span>
        <span className="block min-w-0 whitespace-normal [overflow-wrap:anywhere] text-xs text-muted-foreground">
          {formatMoney(mark?.amount ?? item.amount, item.currency)} · {hint}
        </span>
      </button>
      <div className="col-start-2 flex shrink-0 gap-1.5">
        {!isKid && (
          <Button
            variant="outline"
            size="icon"
            aria-label="Не выплачено"
            aria-pressed={status === "unpaid"}
            disabled={set.isPending}
            className={cn(status === "unpaid" && "border-expense bg-expense text-primary-foreground hover:bg-expense/90")}
            onClick={() => set.mutate(status === "unpaid" ? null : "unpaid")}
          >
            <X />
          </Button>
        )}
        <Button
          variant="outline"
          size="icon"
          aria-label={isKid ? "Пришло" : "Выплачено"}
          aria-pressed={status === "paid"}
          disabled={set.isPending}
          className={cn(status === "paid" && "border-income bg-income text-primary-foreground hover:bg-income/90")}
          onClick={() => set.mutate(status === "paid" ? null : "paid")}
        >
          <Check />
        </Button>
      </div>
    </li>
  );
}

/** Create or edit a monthly payment (name, who pays, amount). */
export function RecurringForm({
  open,
  onOpenChange,
  editing,
  kind,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: RecurringItem | null;
  kind: RecurringKind;
}) {
  const [name, setName] = useState("");
  const [person, setPerson] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<Currency>("BYN");
  const isKid = (editing?.kind ?? kind) === "kid";

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? "");
    setPerson(editing?.person ?? "");
    setAmount(amountText(editing?.amount));
    setCurrency(editing?.currency ?? "BYN");
  }, [open, editing]);

  const close = () => onOpenChange(false);
  const save = useFormMutation(
    "recurring",
    async () => {
      if (!name.trim()) throw new FormError("Введите название");
      const a = parseAmount(amount, currency);
      if (a == null) throw new FormError("Введите сумму больше нуля");
      await saveRecurring(
        { kind: editing?.kind ?? kind, name: name.trim(), person: isKid ? null : person.trim() || null, amount: a, currency },
        editing?.id,
      );
    },
    editing ? "Сохранено" : "Добавлено",
    close,
  );
  const del = useFormMutation("recurring", () => removeRow("recurring_items", editing!.id), "Удалено", close);

  return (
    <FormDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? editing.name : isKid ? "Ежемесячно для Мишки" : "Планируемый доход"}
      onSubmit={() => save.mutate()}
      saving={save.isPending}
      onDelete={editing ? () => del.mutate() : undefined}
      deleting={del.isPending}
    >
      <div className="grid min-w-0 grid-cols-1 gap-2">
        <Label htmlFor="r-name">Название</Label>
        <Input id="r-name" className="h-12 rounded-xl bg-card" placeholder={isKid ? "Пособие" : "Пашка на семью"} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
      </div>
      {!isKid && (
        <div className="grid min-w-0 grid-cols-1 gap-2">
          <Label htmlFor="r-person">Кто платит (для долга, если не заплатит)</Label>
          <Input id="r-person" className="h-12 rounded-xl bg-card" placeholder="Пашка" value={person} onChange={(e) => setPerson(e.target.value)} maxLength={60} />
        </div>
      )}
      <AmountField id="r-amount" label="Сумма в месяц" value={amount} onChange={setAmount} currency={currency} onCurrency={setCurrency} />
      <p className="-mt-2 text-xs text-muted-foreground">Новая сумма применится к месяцам, которые ещё не отмечены.</p>
    </FormDrawer>
  );
}
