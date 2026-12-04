import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AmountField } from "@/components/budget/AmountField";
import { FormDrawer } from "@/components/budget/FormDrawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { issueKidLoan, returnKidLoan, type KidCapitalEntry, type KidLoan } from "@/lib/data";
import { formatMoney, kidAvailable, parseTransferAmount, validDebtDates, type Currency } from "@/lib/finance";

function today() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function KidLoanForm({ open, onOpenChange, entries, returning }: {
  open: boolean; onOpenChange: (open: boolean) => void; entries: KidCapitalEntry[]; returning: KidLoan | null;
}) {
  const qc = useQueryClient();
  const [person, setPerson] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<Currency>("BYN");
  const [date, setDate] = useState(today());
  const [due, setDue] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => {
    if (!open) return;
    setPerson(""); setAmount(""); setCurrency("BYN"); setDate(today()); setDue(""); setNote("");
  }, [open, returning]);
  const balance = kidAvailable(entries, currency);
  const save = useMutation({
    mutationFn: async () => {
      if (returning) {
        if (!date || !validDebtDates(returning.issued_on, date)) throw new Error("Дата возврата не может быть раньше выдачи");
        await returnKidLoan(returning.id, date);
      } else {
        if (!person.trim() || !date) throw new Error("Укажите, кому выданы деньги, и дату выдачи");
        if (due && due < date) throw new Error("Срок возврата не может быть раньше выдачи");
        const value = parseTransferAmount(amount, currency, balance);
        if (value == null) throw new Error("Проверьте сумму: у Мишки должно хватать денег в этой валюте");
        await issueKidLoan({ person: person.trim(), amount: value, currency, issuedOn: date, dueDate: due, note: note.trim() });
      }
    },
    onSuccess: async () => {
      await Promise.all([qc.invalidateQueries({ queryKey: ["kid"] }), qc.invalidateQueries({ queryKey: ["kid-loans"] })]);
      toast.success(returning ? "Долг возвращён в капитал Мишки" : "Деньги Мишки выданы в долг");
      onOpenChange(false);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Не удалось сохранить: проверьте сумму и дату"),
  });
  return (
    <FormDrawer open={open} onOpenChange={onOpenChange} title={returning ? "Возврат долга Мишке" : "Дать в долг из капитала Мишки"}
      onSubmit={() => save.mutate()} saving={save.isPending} submitLabel={returning ? "Вернуть в капитал" : "Выдать в долг"}>
      {returning ? <p className="text-sm">{returning.person} · {formatMoney(returning.amount, returning.currency)}</p> : <>
        <p className="text-sm text-muted-foreground">Доступно: {formatMoney(balance, currency)}</p>
        <div className="grid gap-2"><Label htmlFor="kid-loan-person">Кому даём в долг</Label><Input id="kid-loan-person" value={person} onChange={(event) => setPerson(event.target.value)} maxLength={60} /></div>
        <AmountField id="kid-loan-amount" label="Сумма займа" value={amount} onChange={setAmount} currency={currency} onCurrency={setCurrency} />
      </>}
      <div className="grid gap-2"><Label htmlFor="kid-loan-date">{returning ? "Дата возврата" : "Дата выдачи"}</Label><Input id="kid-loan-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></div>
      {!returning && <>
        <div className="grid gap-2"><Label htmlFor="kid-loan-due">Вернуть до</Label><Input id="kid-loan-due" type="date" value={due} onChange={(event) => setDue(event.target.value)} /></div>
        <div className="grid gap-2"><Label htmlFor="kid-loan-note">Заметка</Label><Input id="kid-loan-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={120} /></div>
      </>}
    </FormDrawer>
  );
}