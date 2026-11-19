import { useEffect, useState } from "react";
import { FormDrawer } from "@/components/budget/FormDrawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { removeRow, saveStock, type Stock } from "@/lib/data";
import { getMoexQuotes } from "@/lib/moex.functions";
import { amountText, FormError, useFormMutation } from "./mutations";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: Stock | null;
}

const toNum = (v: string) => Number(v.replace(/[\s\u00a0]/g, "").replace(",", "."));

export function StockForm({ open, onOpenChange, editing }: Props) {
  const [ticker, setTicker] = useState("");
  const [qty, setQty] = useState("");
  const [avg, setAvg] = useState("");

  useEffect(() => {
    if (!open) return;
    setTicker(editing?.ticker ?? "");
    setQty(amountText(editing?.quantity));
    setAvg(amountText(editing?.avg_price));
  }, [open, editing]);

  const close = () => onOpenChange(false);
  const save = useFormMutation(
    "stocks",
    async () => {
      const t = ticker.trim().toUpperCase();
      if (!/^[A-Z0-9]{1,12}$/.test(t)) throw new FormError("Тикер — латинские буквы, например SBER");
      const q = toNum(qty);
      if (!Number.isFinite(q) || q <= 0) throw new FormError("Сколько у вас акций?");
      let a: number | null = null;
      if (avg.trim()) {
        a = toNum(avg);
        if (!Number.isFinite(a) || a < 0) throw new FormError("Проверьте цену покупки");
      }
      const { quotes, error } = await getMoexQuotes({ data: { tickers: [t] } });
      if (error) throw new FormError(error);
      const quote = quotes[t];
      if (!quote) throw new FormError(`Не нашла ${t} на Мосбирже`);
      await saveStock({ ticker: t, name: quote.name, quantity: q, avg_price: a }, editing?.id);
    },
    editing ? "Акции обновлены" : "Акции добавлены",
    close,
  );
  const del = useFormMutation("stocks", () => removeRow("stocks", editing!.id), "Акции удалены", close);

  return (
    <FormDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? editing.name ?? editing.ticker : "Акции Мосбиржи"}
      onSubmit={() => save.mutate()}
      saving={save.isPending}
      submitLabel={save.isPending ? "Проверяю…" : "Сохранить"}
      onDelete={editing ? () => del.mutate() : undefined}
      deleting={del.isPending}
    >
      <div className="grid min-w-0 grid-cols-1 gap-2">
        <Label htmlFor="s-ticker">Тикер</Label>
        <Input
          id="s-ticker"
          autoCapitalize="characters"
          autoComplete="off"
          className="h-12 rounded-xl bg-card font-display text-lg uppercase"
          placeholder="SBER"
          value={ticker}
          onChange={(e) => setTicker(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
          maxLength={12}
        />
        <p className="text-xs text-muted-foreground">Например: SBER — Сбербанк, GAZP — Газпром, LKOH — Лукойл, YDEX — Яндекс</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="grid min-w-0 grid-cols-1 gap-2">
          <Label htmlFor="s-qty">Сколько штук</Label>
          <Input id="s-qty" inputMode="decimal" className="h-12 rounded-xl bg-card" placeholder="10" value={qty} onChange={(e) => setQty(e.target.value)} />
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-2">
          <Label htmlFor="s-avg">Цена покупки, ₽</Label>
          <Input id="s-avg" inputMode="decimal" className="h-12 rounded-xl bg-card" placeholder="Необязательно" value={avg} onChange={(e) => setAvg(e.target.value)} />
        </div>
      </div>
    </FormDrawer>
  );
}
