import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, ScanLine, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CATEGORIES } from "@/lib/categories";
import { isCurrency, parseAmount, type Currency, type Txn, type TxnKind } from "@/lib/finance";
import { AmountField } from "@/components/budget/AmountField";
import { CategoryPicker } from "@/components/budget/CategoryPicker";
import { useCategories } from "@/hooks/use-categories";
import { blobToDataUrl, resizeImage } from "@/lib/image";
import { scanReceipt } from "@/lib/receipt.functions";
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
  const { list } = useCategories();
  const fileRef = useRef<HTMLInputElement>(null);
  const scan = useServerFn(scanReceipt);
  const [scanning, setScanning] = useState(false);

  async function onReceipt(file: File | undefined) {
    if (!file) return;
    setScanning(true);
    try {
      const image = await blobToDataUrl(await resizeImage(file, 1600, 0.85));
      const r = await scan({ data: { image, categories: list("expense") } });
      if (r.error && r.amount == null) {
        toast.error(r.error);
        return;
      }
      setKind("expense");
      if (r.amount != null) setAmount(String(r.amount).replace(".", ","));
      if (r.currency && isCurrency(r.currency)) setCurrency(r.currency);
      if (r.date) setDate(r.date);
      if (r.category) setCategory(r.category);
      if (r.store) setNote(r.store);
      toast.success("Чек распознан — проверьте и сохраните");
    } catch {
      toast.error("Не удалось распознать чек");
    } finally {
      setScanning(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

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
      const value = parseAmount(amount, currency);
      if (value == null) throw new Error("amount");
      return saveTransaction(
        {
          kind,
          amount: value,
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
      void qc.invalidateQueries({ queryKey: ["analytics"] });
      toast.success(editing ? "Операция обновлена" : "Записано");
      onOpenChange(false);
    },
    onError: (e) => {
      toast.error(e instanceof Error && e.message === "amount" ? "Введите сумму больше нуля" : "Не удалось сохранить");
    },
  });

  const remove = useMutation({
    mutationFn: async () => { if (editing) await deleteTransaction(editing.id); },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["transactions"] });
      void qc.invalidateQueries({ queryKey: ["trash"] });
      void qc.invalidateQueries({ queryKey: ["analytics"] });
      toast.success("Операция перемещена в корзину");
      onOpenChange(false);
    },
    onError: () => toast.error("Не удалось удалить"),
  });

  function switchKind(next: TxnKind) {
    setKind(next);
    if (!list(next).includes(category)) setCategory(CATEGORIES[next][0] ?? "Другое");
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

          {!editing && (
            <>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                aria-label="Фото чека"
                onChange={(e) => void onReceipt(e.target.files?.[0])}
              />
              <Button type="button" variant="outline" disabled={scanning} onClick={() => fileRef.current?.click()}>
                {scanning ? <Loader2 className="animate-spin" /> : <ScanLine />}
                {scanning ? "Читаю чек…" : "Сфотографировать чек"}
              </Button>
            </>
          )}

          <AmountField
            id="amount"
            label="Сумма"
            value={amount}
            onChange={setAmount}
            currency={currency}
            onCurrency={setCurrency}
          />

          <CategoryPicker kind={kind} value={category} onChange={setCategory} />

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
