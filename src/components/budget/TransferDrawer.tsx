import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, Coins } from "lucide-react";
import { toast } from "sonner";

import { AmountField } from "@/components/budget/AmountField";
import { CategoryPicker } from "@/components/budget/CategoryPicker";
import { FormDrawer } from "@/components/budget/FormDrawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { goalsQuery, holdingsQuery, kidQuery, transferMoney } from "@/lib/data";
import { formatMoney, parseTransferAmount } from "@/lib/finance";
import { transferAccounts, transferDestinations } from "@/lib/transfer";

function todayIso() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialSource?: string | undefined;
}

const SELECT_CLASS = "min-h-12 w-full min-w-0 rounded-xl bg-card";

export function TransferDrawer({ open, onOpenChange, initialSource }: Props) {
  const qc = useQueryClient();
  const { data: goals = [], isLoading: goalsLoading } = useQuery({ ...goalsQuery, enabled: open });
  const { data: holdings = [], isLoading: holdingsLoading } = useQuery({ ...holdingsQuery, enabled: open });
  const { data: kid = [], isLoading: kidLoading } = useQuery({ ...kidQuery, enabled: open });
  const accounts = useMemo(() => transferAccounts(goals, holdings, kid), [goals, holdings, kid]);
  const [sourceKey, setSourceKey] = useState("");
  const [destinationKey, setDestinationKey] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Жильё");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(todayIso());

  useEffect(() => {
    if (!open) return;
    setSourceKey("");
    setDestinationKey("");
    setAmount("");
    setCategory("Жильё");
    setNote("");
    setDate(todayIso());
  }, [open, initialSource]);

  useEffect(() => {
    if (!open || sourceKey || accounts.length === 0) return;
    const initial = accounts.find((account) => account.key === initialSource || (initialSource === "kid" && account.kind === "kid"));
    const coins = accounts.find((account) => account.section === "Монетки");
    const selected = initial ?? coins ?? accounts[0];
    if (selected) setSourceKey(selected.key);
  }, [open, sourceKey, accounts, initialSource]);

  const source = accounts.find((account) => account.key === sourceKey);
  const destinations = source ? transferDestinations(accounts, source) : [];
  const destination = accounts.find((account) => account.key === destinationKey);
  const isExpense = destinationKey === "expense";
  const loading = goalsLoading || holdingsLoading || kidLoading;

  const save = useMutation({
    mutationFn: async () => {
      if (!source) throw new Error("SOURCE_NOT_FOUND");
      if (!destinationKey) throw new Error("DESTINATION_NOT_FOUND");
      const value = parseTransferAmount(amount, source.currency, source.balance);
      if (value == null) throw new Error("INVALID_AMOUNT");
      const destinationKind = isExpense ? "expense" : destinationKey === "kid" ? "kid" : destination?.kind;
      if (!destinationKind) throw new Error("DESTINATION_NOT_FOUND");
      await transferMoney({
        sourceKind: source.kind,
        sourceId: source.id,
        sourceCurrency: source.currency,
        destinationKind,
        ...(destination ? { destinationId: destination.id } : {}),
        amount: value,
        category: isExpense ? category : "",
        note: note.trim(),
        occurredOn: date,
      });
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["goals"] }),
        qc.invalidateQueries({ queryKey: ["holdings"] }),
        qc.invalidateQueries({ queryKey: ["kid"] }),
        qc.invalidateQueries({ queryKey: ["transactions"] }),
      ]);
      toast.success(isExpense ? "Деньги списаны, расход записан" : "Перевод выполнен");
      onOpenChange(false);
    },
    onError: (error) => {
      const message = error instanceof Error ? error.message : "";
      if (message.includes("NOT_ENOUGH") || message.includes("INVALID_AMOUNT")) toast.error("Проверьте сумму: на счёте должно хватать денег");
      else if (message.includes("CURRENCY_MISMATCH")) toast.error("Между разделами можно переводить деньги в одной валюте");
      else if (message.includes("SAME_ACCOUNT")) toast.error("Выберите другой раздел для перевода");
      else if (message.includes("DESTINATION_NOT_FOUND")) toast.error("Выберите, куда перевести деньги");
      else toast.error("Не удалось выполнить перевод");
    },
  });

  return (
    <FormDrawer
      open={open}
      onOpenChange={onOpenChange}
      title="Перевести деньги"
      onSubmit={() => save.mutate()}
      saving={save.isPending}
      submitLabel={isExpense ? "Списать в расход" : "Перевести"}
      submitDisabled={!source || !destinationKey || loading}
    >
      {loading ? (
        <p className="py-4 text-center text-sm text-muted-foreground">Загружаю ваши разделы…</p>
      ) : accounts.length === 0 ? (
        <p className="rounded-2xl bg-secondary p-4 text-sm text-muted-foreground">Сначала создайте копилку или добавьте сбережения.</p>
      ) : (
        <>
          <div className="grid min-w-0 grid-cols-1 gap-2">
            <Label htmlFor="transfer-source">Откуда</Label>
            <Select
              value={sourceKey}
              onValueChange={(value) => {
                setSourceKey(value);
                setDestinationKey("");
                setAmount("");
              }}
            >
              <SelectTrigger id="transfer-source" className={SELECT_CLASS}><SelectValue placeholder="Выберите источник" /></SelectTrigger>
              <SelectContent>
              {accounts.map((account) => (
                <SelectItem key={account.key} value={account.key}>
                  {account.section} · {account.name} — {formatMoney(account.balance, account.currency)}
                </SelectItem>
              ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex justify-center text-muted-foreground" aria-hidden="true">
            <ArrowDown className="size-5" />
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-2">
            <Label htmlFor="transfer-destination">Куда</Label>
            <Select value={destinationKey} onValueChange={setDestinationKey}>
              <SelectTrigger id="transfer-destination" className={SELECT_CLASS}><SelectValue placeholder="Выберите раздел" /></SelectTrigger>
              <SelectContent>
              {destinations.map((account) => (
                <SelectItem key={account.key} value={account.key}>
                  {account.section} · {account.name}
                </SelectItem>
              ))}
              {source?.kind !== "kid" && <SelectItem value="kid">Капитал Мишки</SelectItem>}
              {source?.kind !== "kid" && <SelectItem value="expense">Расход · например, коммуналка</SelectItem>}
              </SelectContent>
            </Select>
            {source?.kind === "kid" && destinations.length === 0 && <p className="text-xs text-muted-foreground">Добавьте свой счёт в «Сбережениях» в валюте денег Мишки.</p>}
          </div>

          {source && <AmountField id="transfer-amount" label="Сумма" value={amount} onChange={setAmount} currency={source.currency} />}

          {isExpense && <CategoryPicker kind="expense" value={category} onChange={setCategory} />}

          <div className="grid grid-cols-2 gap-3">
            <div className="grid min-w-0 grid-cols-1 gap-2">
              <Label htmlFor="transfer-date">Дата</Label>
              <Input id="transfer-date" type="date" className="h-11 rounded-xl bg-card" value={date} onChange={(event) => setDate(event.target.value)} />
            </div>
            <div className="grid min-w-0 grid-cols-1 gap-2">
              <Label htmlFor="transfer-note">Комментарий</Label>
              <Input
                id="transfer-note"
                className="h-11 rounded-xl bg-card"
                placeholder={isExpense ? "Коммуналка" : "Необязательно"}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={120}
              />
            </div>
          </div>

          {source?.section === "Монетки" && (
            <p className="flex items-center gap-2 rounded-2xl bg-accent px-3 py-2 text-xs text-accent-foreground">
              <Coins className="size-4 shrink-0" /> Монетки будут списаны из банки — их не нужно убирать вручную.
            </p>
          )}
        </>
      )}
    </FormDrawer>
  );
}
