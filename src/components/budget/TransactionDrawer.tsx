import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CATEGORIES, categoryIcon } from "@/lib/categories";
import { CURRENCIES, CURRENCY_LABELS, type Currency, type Txn, type TxnKind } from "@/lib/finance";
import { deleteTransaction, saveTransaction } from "@/lib/transactions";
import { cn } from "@/lib/utils";

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: Txn | null;
  defaultCurrency: Currency;
}

export function TransactionDrawer({ open, onOpenChange, editing, defaultCurrency }: Props) {
  const qc = useQueryClient();
  const [kind, setKind] = useState<TxnKind>("expense");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<Currency>(defaultCurrency);
  const [category, setCategory] = useState(CATEGORIES.expense[0] ?? "Другое");
  const [date, setDate] = useState(todayIso());
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setKind(editing.kind);
      setAmount(String(editing.amount).replace(".", ","));
      setCurrency(editing.currency);
      setCategory(editing.category);
      setDate(editing.occurred_on);
      setNote(editing.note ?? "");
    } else {
      setKind("expense");
      setAmount("");
      setCurrency(defaultCurrency);
      setCategory(CATEGORIES.expense[0] ?? "Другое");
      setDate(todayIso());
      setNote("");
    }
  }, [open, editing, defaultCurrency]);

  const save = useMutation({
    mutationFn: () => {
      const value = Number(amount.replace(/\s/g, "").replace(",", "."));
      if (!Number.isFinite(value) || value <= 0) throw new Error("amount");
      return saveTransaction(
        {
          kind,
          amount: Math.round(value * 100) / 100,
          currency,
          category,
          note: note.trim() || null,
          occurred_on: date,
        },
        editing?.id,
      );
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["transactions"] });
      toast.success(editing ? "Операция обновлена" : "Записано");
      onOpenChange(false);
    },
    onError: (e) => {
      toast.error(e instanceof Error && e.message === "amount" ? "Введите сумму больше нуля" : "Не удалось сохранить");
    },
  });

  const remove = useMutation({
    mutationFn: () => deleteTransaction(editing!.id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["transactions"] });
      toast.success("Операция удалена");
      onOpenChange(false);
    },
    onError: () => toast.error("Не удалось удалить"),
  });

  function switchKind(next: TxnKind) {
    setKind(next);
    if (!CATEGORIES[next].includes(category)) setCategory(CATEGORIES[next][0] ?? "Другое");
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    save.mutate();
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="mx-auto max-h-[94vh] w-full max-w-lg rounded-t-3xl border-0 bg-background">
        <DrawerHeader className="pb-2 text-left">
          <DrawerTitle className="font-display text-xl">
            {editing ? "Изменить операцию" : "Новая операция"}
          </DrawerTitle>
          <DrawerDescription className="sr-only">Сумма, валюта, категория и дата</DrawerDescription>
        </DrawerHeader>

        <form onSubmit={onSubmit} className="grid w-full min-w-0 grid-cols-1 gap-5 overflow-y-auto px-4 pb-6">
          <div className="grid grid-cols-2 gap-1 rounded-full bg-secondary p-1">
            {(["expense", "income"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => switchKind(k)}
                className={cn(
                  "h-10 rounded-full text-sm font-semibold transition-colors",
                  kind === k
                    ? k === "expense"
                      ? "bg-expense text-primary-foreground"
                      : "bg-income text-primary-foreground"
                    : "text-muted-foreground",
                )}
              >
                {k === "expense" ? "Расход" : "Доход"}
              </button>
            ))}
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-2">
            <Label htmlFor="amount">Сумма</Label>
            <div className="flex items-center gap-2 rounded-2xl border bg-card px-4 shadow-card">
              <input
                id="amount"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0,00"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d.,\s]/g, ""))}
                className="h-16 w-full min-w-0 flex-1 bg-transparent font-display text-3xl font-semibold outline-none placeholder:text-muted-foreground/50"
              />
              <span className="font-display text-xl text-muted-foreground">
                {CURRENCY_LABELS[currency].symbol}
              </span>
            </div>
            <div className="flex gap-2">
              {CURRENCIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCurrency(c)}
                  className={cn(
                    "h-9 flex-1 rounded-full border text-sm font-semibold transition-colors",
                    currency === c ? "border-primary bg-primary text-primary-foreground" : "bg-card text-foreground",
                  )}
                  aria-pressed={currency === c}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-2">
            <Label>Категория</Label>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {CATEGORIES[kind].map((c) => {
                const Icon = categoryIcon(c);
                const active = category === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategory(c)}
                    aria-pressed={active}
                    className={cn(
                      "flex flex-col items-center gap-1.5 rounded-2xl border px-1 py-3 text-xs font-medium transition-colors",
                      active ? "border-primary bg-accent text-accent-foreground" : "bg-card text-muted-foreground",
                    )}
                  >
                    <Icon className="size-5" />
                    {c}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid min-w-0 grid-cols-1 gap-2">
              <Label htmlFor="date">Дата</Label>
              <Input id="date" type="date" className="h-11 rounded-xl bg-card" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="grid min-w-0 grid-cols-1 gap-2">
              <Label htmlFor="note">Комментарий</Label>
              <Input id="note" className="h-11 rounded-xl bg-card" placeholder="Необязательно" value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} />
            </div>
          </div>

          <div className="flex gap-2 pt-1">
            {editing && (
              <Button
                type="button"
                variant="outline"
                size="lg"
                aria-label="Удалить операцию"
                className="px-4 text-destructive"
                disabled={remove.isPending}
                onClick={() => remove.mutate()}
              >
                <Trash2 />
              </Button>
            )}
            <Button type="submit" size="lg" className="flex-1" disabled={save.isPending}>
              {save.isPending ? "Сохраняю…" : "Сохранить"}
            </Button>
          </div>
        </form>
      </DrawerContent>
    </Drawer>
  );
}
