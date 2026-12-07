import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AmountField } from "@/components/budget/AmountField";
import { FormDrawer, Segmented } from "@/components/budget/FormDrawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { removeRow, saveMining, recordMining, recordPricedMining, buyMiningBitcoin, type Mining } from "@/lib/data";
import { formatMoney, parseAmount, miningBalance, miningReturnAvailable, bitcoinAveragePrice, bitcoinLotValue, validMiningHistoryChange } from "@/lib/finance";
import { amountText, FormError, useFormMutation } from "./mutations";
import { writeMiningEntry, type MiningEntry } from "@/lib/mining-entries";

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
      if (m < (editing?.priced_mined_btc ?? 0)) throw new FormError("Общая добыча не может быть меньше добычи с записанными ценами");
      const w = !withdrawn.trim() || withdrawn.trim() === "0" ? 0 : parseAmount(withdrawn, "BTC");
      if (w == null || w < (editing?.returned_btc ?? 0) || miningBalance(m, w, editing?.returned_btc ?? 0, editing?.purchased_btc ?? 0) === 0 && w > m + (editing?.returned_btc ?? 0) + (editing?.purchased_btc ?? 0)) throw new FormError("Проверьте снятую сумму с учётом покупок и возвратов");
      await saveMining({ name: name.trim(), invested_usd: inv, ...(editing ? {} : { mined_btc: m, withdrawn_btc: w }), note: note.trim() || null }, editing?.id);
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
      {!editing && <><AmountField id="m-mined" label="Сколько добыто всего" value={mined} onChange={setMinedText} currency="BTC" size="md" placeholder="0" />
      <AmountField id="m-withdrawn" label="Сколько снято всего" value={withdrawn} onChange={setWithdrawn} currency="BTC" size="md" placeholder="0" /></>}
      <div className="grid min-w-0 grid-cols-1 gap-2">
        <Label htmlFor="m-note">Заметка</Label>
        <Input id="m-note" className="h-11 rounded-xl bg-card" placeholder="Необязательно" value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} />
      </div>
    </FormDrawer>
  );
}

/** Adds freshly mined bitcoin to the total. */
export function MiningAdd({ item, onOpenChange, initialMode = "add", editing = null }: { item: Mining | null; onOpenChange: (o: boolean) => void; initialMode?: "add" | "withdraw" | "return" | "buy"; editing?: MiningEntry | null }) {
  const qc = useQueryClient();
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<"add" | "withdraw" | "return" | "buy">(initialMode);
  const [cost, setCost] = useState("");
  const [price, setPrice] = useState("");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => {
    if (item) { const now = new Date(); setAmount(amountText(editing?.btc)); setCost(amountText(editing?.usd_amount)); setPrice(amountText(editing?.price_usd)); setMode(editing?.kind ?? initialMode); setDate(editing ? editing.occurred_on ?? "" : `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`); setNote(editing?.note ?? ""); }
  }, [item, initialMode, editing]);
  const close = () => { void qc.invalidateQueries({ queryKey: ["mining-entries"] }); onOpenChange(false); };
  const save = useFormMutation(
    "mining",
    async () => {
      if (!item) return;
      const v = parseAmount(amount, "BTC");
      if (v == null) throw new FormError("Введите сумму биткоинов");
      if (!validMiningHistoryChange(item, editing, { kind: mode, btc: v })) throw new FormError("Проверьте остаток: снятия не должны превышать доступные BTC, а возвраты — снятия");
      const usd = mode === "buy" ? parseAmount(cost, "USD") : null;
      const usdPrice = mode === "add" ? parseAmount(price, "USD") : null;
      if (mode === "buy" && usd == null) throw new FormError("Укажите, сколько долларов потрачено");
      if (mode === "add" && usdPrice == null && !(editing?.kind === "add" && editing.price_usd == null && !price.trim())) throw new FormError("Укажите цену одного BTC на момент добычи");
      if (!editing && mode === "withdraw" && v > miningBalance(item.mined_btc, item.withdrawn_btc, item.returned_btc, item.purchased_btc)) throw new FormError("На балансе нет столько биткоинов");
      if (!editing && mode === "return" && v > miningReturnAvailable(item.withdrawn_btc, item.returned_btc)) throw new FormError("Нельзя вернуть больше, чем снято и ещё не возвращено");
      try { await writeMiningEntry({ ...(editing ? { id: editing.id } : {}), miningId: item.id, kind: mode, btc: v, price: usdPrice, usd, date: date || null, note: note.trim() }); }
      catch (error) { const message = typeof error === "object" && error != null && "message" in error ? String(error.message) : ""; throw new FormError(message.includes("NOT_ENOUGH") ? "После изменения не хватит биткоинов для записанных снятий" : message.includes("RETURN_EXCEEDS") ? "Возвраты не могут превышать снятия" : "Не удалось сохранить запись"); }
    },
    mode === "buy" ? "Покупка записана" : mode === "add" ? "Добыча записана" : mode === "return" ? "Биткоины возвращены" : "Снятие записано",
    close,
  );
  const remove = useFormMutation("mining", async () => { if (!editing || !item) return; try { await writeMiningEntry({ id: editing.id, miningId: item.id, kind: editing.kind, btc: editing.btc, price: editing.price_usd, usd: editing.usd_amount, date: editing.occurred_on, note: editing.note ?? "", deleting: true }); } catch { throw new FormError("Нельзя удалить запись: она нужна для уже записанных снятий или возвратов"); } }, "Запись перемещена в корзину", close);
  return (
    <FormDrawer
      open={item != null}
      onOpenChange={onOpenChange}
      title={item ? `Майнинг · ${item.name}` : ""}
      onSubmit={() => save.mutate()}
      saving={save.isPending}
      onDelete={editing ? () => remove.mutate() : undefined}
      deleting={remove.isPending}
      submitLabel={mode === "buy" ? "Записать покупку" : mode === "add" ? "Добавить добычу" : mode === "return" ? "Вернуть биткоины" : "Записать снятие"}
    >
      {item && (
        <>
          <p className="-mt-3 text-sm text-muted-foreground">На балансе: {formatMoney(miningBalance(item.mined_btc, item.withdrawn_btc, item.returned_btc, item.purchased_btc), "BTC")}</p>
          <Segmented value={mode} onChange={setMode} options={[{ value: "add", label: "Добыча" }, { value: "withdraw", label: "Снятие" }, { value: "return", label: "Возврат" }, { value: "buy", label: "Покупка" }]} />
          {mode === "return" && <p className="text-sm text-muted-foreground">Можно вернуть: {formatMoney(miningReturnAvailable(item.withdrawn_btc, item.returned_btc), "BTC")}</p>}
          <AmountField id="m-add" label={mode === "buy" ? "Куплено биткоинов" : mode === "add" ? "Добыто сейчас" : mode === "return" ? "Вернуть биткоинов" : "Снято биткоинов"} value={amount} onChange={(text) => { setAmount(text); if (mode === "buy") { const btc = parseAmount(text, "BTC"); const usdPrice = parseAmount(price, "USD"); if (btc != null && usdPrice != null) setCost(amountText(bitcoinLotValue(btc, usdPrice))); } }} currency="BTC" />
          {mode === "buy" && <>
            <AmountField id="m-buy-price" label="Цена покупки 1 BTC" value={price} onChange={(text) => { setPrice(text); const btc = parseAmount(amount, "BTC"); const usdPrice = parseAmount(text, "USD"); if (btc != null && usdPrice != null) setCost(amountText(bitcoinLotValue(btc, usdPrice))); }} currency="USD" size="md" />
            <AmountField id="m-buy-cost" label="Потрачено долларов" value={cost} onChange={(text) => { setCost(text); const btc = parseAmount(amount, "BTC"); const usd = parseAmount(text, "USD"); if (btc != null && usd != null) setPrice(amountText(bitcoinAveragePrice(btc, usd))); }} currency="USD" size="md" />
          </>}
          {mode === "add" && <>
            <AmountField id="m-mined-price" label="Цена 1 BTC при добыче" value={price} onChange={setPrice} currency="USD" size="md" />
            <p className="text-sm text-muted-foreground">Стоимость добавленной добычи: {parseAmount(amount, "BTC") != null && parseAmount(price, "USD") != null ? formatMoney(bitcoinLotValue(parseAmount(amount, "BTC") ?? 0, parseAmount(price, "USD") ?? 0) ?? 0, "USD") : "—"}</p>
          </>}
          <div className="grid min-w-0 gap-2"><Label htmlFor="mining-entry-date">Дата записи</Label><Input id="mining-entry-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <div className="grid min-w-0 gap-2"><Label htmlFor="mining-entry-note">Комментарий</Label><Input id="mining-entry-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></div>
        </>
      )}
    </FormDrawer>
  );
}
