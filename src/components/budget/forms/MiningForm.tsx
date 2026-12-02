import { useEffect, useState } from "react";
import { AmountField } from "@/components/budget/AmountField";
import { FormDrawer, Segmented } from "@/components/budget/FormDrawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { removeRow, saveMining, recordMining, type Mining } from "@/lib/data";
import { formatMoney, parseAmount, miningBalance } from "@/lib/finance";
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
  const [withdrawn, setWithdrawn] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? "");
    setInvested(amountText(editing?.invested_usd));
    setMinedText(editing ? amountText(editing.mined_btc) : "");
    setWithdrawn(editing ? amountText(editing.withdrawn_btc) : "");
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
      const w = !withdrawn.trim() || withdrawn.trim() === "0" ? 0 : parseAmount(withdrawn, "BTC");
      if (w == null || w > m) throw new FormError("Снято не может быть больше, чем добыто");
      await saveMining({ name: name.trim(), invested_usd: inv, mined_btc: m, withdrawn_btc: w, note: note.trim() || null }, editing?.id);
    },
    editing ? "Сохранено" : "Майнинг добавлен",
    close,
  );
  const del = useFormMutation("mining", async () => { if (editing) await removeRow("mining", editing.id); }, "Удалено", close);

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
      <AmountField id="m-withdrawn" label="Сколько снято всего" value={withdrawn} onChange={setWithdrawn} currency="BTC" size="md" placeholder="0" />
      <div className="grid min-w-0 grid-cols-1 gap-2">
        <Label htmlFor="m-note">Заметка</Label>
        <Input id="m-note" className="h-11 rounded-xl bg-card" placeholder="Необязательно" value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} />
      </div>
    </FormDrawer>
  );
}

/** Adds freshly mined bitcoin to the total. */
export function MiningAdd({ item, onOpenChange, initialMode = "add" }: { item: Mining | null; onOpenChange: (o: boolean) => void; initialMode?: "add" | "withdraw" }) {
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<"add" | "withdraw">(initialMode);
  useEffect(() => {
    if (item) { setAmount(""); setMode(initialMode); }
  }, [item, initialMode]);
  const close = () => onOpenChange(false);
  const save = useFormMutation(
    "mining",
    async () => {
      if (!item) return;
      const v = parseAmount(amount, "BTC");
      if (v == null) throw new FormError("Введите сумму биткоинов");
      if (mode === "withdraw" && v > miningBalance(item.mined_btc, item.withdrawn_btc)) throw new FormError("На балансе нет столько биткоинов");
      await recordMining(item.id, v, mode);
    },
    mode === "add" ? "Добыча записана" : "Снятие записано",
    close,
  );
  return (
    <FormDrawer
      open={item != null}
      onOpenChange={onOpenChange}
      title={item ? `Майнинг · ${item.name}` : ""}
      onSubmit={() => save.mutate()}
      saving={save.isPending}
      submitLabel={mode === "add" ? "Добавить добычу" : "Записать снятие"}
    >
      {item && (
        <>
          <p className="-mt-3 text-sm text-muted-foreground">На балансе: {formatMoney(miningBalance(item.mined_btc, item.withdrawn_btc), "BTC")}</p>
          <Segmented value={mode} onChange={setMode} options={[{ value: "add", label: "Добыча" }, { value: "withdraw", label: "Снятие" }]} />
          <AmountField id="m-add" label={mode === "add" ? "Добыто сейчас" : "Снято биткоинов"} value={amount} onChange={setAmount} currency="BTC" />
        </>
      )}
    </FormDrawer>
  );
}
