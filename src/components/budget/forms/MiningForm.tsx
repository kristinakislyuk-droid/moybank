import { useEffect, useState } from "react";
import { AmountField } from "@/components/budget/AmountField";
import { FormDrawer } from "@/components/budget/FormDrawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { removeRow, saveMining, setMined, type Mining } from "@/lib/data";
import { formatMoney, parseAmount } from "@/lib/finance";
import { amountText, FormError, useFormMutation } from "./mutations";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: Mining | null;
}

export function MiningForm({ open, onOpenChange, editing }: Props) {
  const [name, setName] = useState("");
  const [invested, setInvested] = useState("");
  const [mined, setMinedText] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? "");
    setInvested(amountText(editing?.invested_usd));
    setMinedText(editing ? amountText(editing.mined_btc) : "");
    setNote(editing?.note ?? "");
  }, [open, editing]);

  const close = () => onOpenChange(false);
  const save = useFormMutation(
    "mining",
    async () => {
      if (!name.trim()) throw new FormError("Введите название");
      const inv = invested.trim() ? parseAmount(invested, "USD") : 0;
      if (inv == null) throw new FormError("Проверьте сумму вложений");
      const m = !mined.trim() || mined.trim() === "0" ? 0 : parseAmount(mined, "BTC");
      if (m == null) throw new FormError("Проверьте, сколько добыто");
      await saveMining({ name: name.trim(), invested_usd: inv, mined_btc: m, note: note.trim() || null }, editing?.id);
    },
    editing ? "Сохранено" : "Майнинг добавлен",
    close,
  );
  const del = useFormMutation("mining", () => removeRow("mining", editing!.id), "Удалено", close);

  return (
    <FormDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? editing.name : "Майнинг биткоина"}
      onSubmit={() => save.mutate()}
      saving={save.isPending}
      onDelete={editing ? () => del.mutate() : undefined}
      deleting={del.isPending}
    >
      <div className="grid min-w-0 grid-cols-1 gap-2">
        <Label htmlFor="m-name">Название</Label>
        <Input id="m-name" className="h-12 rounded-xl bg-card" placeholder="Асик Antminer S21" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
      </div>
      <AmountField id="m-invested" label="Сколько вложено" value={invested} onChange={setInvested} currency="USD" />
      <AmountField id="m-mined" label="Сколько добыто всего" value={mined} onChange={setMinedText} currency="BTC" size="md" placeholder="0" />
      <div className="grid min-w-0 grid-cols-1 gap-2">
        <Label htmlFor="m-note">Заметка</Label>
        <Input id="m-note" className="h-11 rounded-xl bg-card" placeholder="Необязательно" value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} />
      </div>
    </FormDrawer>
  );
}

/** Adds freshly mined bitcoin to the total. */
export function MiningAdd({ item, onOpenChange }: { item: Mining | null; onOpenChange: (o: boolean) => void }) {
  const [amount, setAmount] = useState("");
  useEffect(() => {
    if (item) setAmount("");
  }, [item]);
  const close = () => onOpenChange(false);
  const save = useFormMutation(
    "mining",
    async () => {
      if (!item) return;
      const v = parseAmount(amount, "BTC");
      if (v == null) throw new FormError("Введите, сколько добыто");
      await setMined(item.id, Math.round((item.mined_btc + v) * 1e8) / 1e8);
    },
    "Добыча записана ⛏️",
    close,
  );
  return (
    <FormDrawer
      open={item != null}
      onOpenChange={onOpenChange}
      title={item ? `Добыча · ${item.name}` : ""}
      onSubmit={() => save.mutate()}
      saving={save.isPending}
      submitLabel="Добавить"
    >
      {item && (
        <>
          <p className="-mt-3 text-sm text-muted-foreground">Уже добыто: {formatMoney(item.mined_btc, "BTC")}</p>
          <AmountField id="m-add" label="Добыто сейчас" value={amount} onChange={setAmount} currency="BTC" />
        </>
      )}
    </FormDrawer>
  );
}
