import { useEffect, useState } from "react";
import { FormDrawer } from "@/components/budget/FormDrawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { setDebtSettled, type Debt } from "@/lib/data";
import { debtTotal, formatMoney, validDebtDates } from "@/lib/finance";
import { FormError, useFormMutation } from "./mutations";

export function DebtReturnForm({ debt, onOpenChange }: { debt: Debt | null; onOpenChange: (open: boolean) => void }) {
  const [date, setDate] = useState("");
  useEffect(() => {
    if (!debt) return;
    const now = new Date();
    setDate(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`);
  }, [debt]);
  const save = useFormMutation("debts", async () => {
    if (!debt) return;
    if (!date || !validDebtDates(debt.issued_on ?? "", date)) throw new FormError("Проверьте дату возврата");
    await setDebtSettled(debt.id, date);
  }, "Долг закрыт, дата возврата сохранена", () => onOpenChange(false));
  return (
    <FormDrawer open={debt != null} onOpenChange={onOpenChange} title="Возврат долга" onSubmit={() => save.mutate()} saving={save.isPending} submitLabel="Отметить возврат">
      {debt && <p className="text-sm">{debt.person} · {formatMoney(debtTotal(debt.amount, debt.interest_pct), debt.currency)}</p>}
      <div className="grid gap-2">
        <Label htmlFor="return-date">Дата возврата</Label>
        <Input id="return-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
      </div>
    </FormDrawer>
  );
}