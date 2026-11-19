import { useEffect, useState } from "react";
import { AmountField } from "@/components/budget/AmountField";
import { FormDrawer, Segmented } from "@/components/budget/FormDrawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { removeRow, saveWish, type Wish } from "@/lib/data";
import { parseAmount, type Currency } from "@/lib/finance";
import { amountText, FormError, useFormMutation } from "./mutations";

export const PRIORITY_LABELS: Record<1 | 2 | 3, string> = { 1: "Очень хочу", 2: "Хочу", 3: "Когда-нибудь" };

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: Wish | null;
  defaultCurrency: Currency;
}

function safeLink(v: string): string | null {
  const t = v.trim();
  if (!t) return null;
  const withProto = /^https?:\/\//i.test(t) ? t : `https://${t}`;
  try {
    return new URL(withProto).toString();
  } catch {
    throw new FormError("Ссылка выглядит неправильно");
  }
}

export function WishForm({ open, onOpenChange, editing, defaultCurrency }: Props) {
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [currency, setCurrency] = useState<Currency>(defaultCurrency);
  const [priority, setPriority] = useState<"1" | "2" | "3">("2");
  const [link, setLink] = useState("");

  useEffect(() => {
    if (!open) return;
    setTitle(editing?.title ?? "");
    setPrice(amountText(editing?.price));
    setCurrency(editing?.currency ?? defaultCurrency);
    setPriority(String(editing?.priority ?? 2) as "1" | "2" | "3");
    setLink(editing?.link ?? "");
  }, [open, editing, defaultCurrency]);

  const close = () => onOpenChange(false);
  const save = useFormMutation(
    "wishes",
    async () => {
      if (!title.trim()) throw new FormError("Что вы хотите?");
      let p: number | null = null;
      if (price.trim()) {
        p = parseAmount(price, currency);
        if (p == null) throw new FormError("Проверьте цену");
      }
      await saveWish(
        { title: title.trim(), price: p, currency, priority: Number(priority), link: safeLink(link) },
        editing?.id,
      );
    },
    editing ? "Желание обновлено" : "Желание добавлено",
    close,
  );
  const del = useFormMutation("wishes", () => removeRow("wishes", editing!.id), "Желание удалено", close);

  return (
    <FormDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Желание" : "Новое желание"}
      onSubmit={() => save.mutate()}
      saving={save.isPending}
      onDelete={editing ? () => del.mutate() : undefined}
      deleting={del.isPending}
    >
      <div className="grid min-w-0 grid-cols-1 gap-2">
        <Label htmlFor="w-title">Что хочется</Label>
        <Input id="w-title" className="h-12 rounded-xl bg-card" placeholder="Новые наушники" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} />
      </div>
      <AmountField id="w-price" label="Цена (необязательно)" value={price} onChange={setPrice} currency={currency} onCurrency={setCurrency} />
      <div className="grid min-w-0 grid-cols-1 gap-2">
        <Label>Насколько важно</Label>
        <Segmented
          value={priority}
          onChange={setPriority}
          options={[
            { value: "1", label: PRIORITY_LABELS[1] },
            { value: "2", label: PRIORITY_LABELS[2] },
            { value: "3", label: PRIORITY_LABELS[3] },
          ]}
        />
      </div>
      <div className="grid min-w-0 grid-cols-1 gap-2">
        <Label htmlFor="w-link">Ссылка</Label>
        <Input id="w-link" inputMode="url" className="h-11 rounded-xl bg-card" placeholder="Необязательно" value={link} onChange={(e) => setLink(e.target.value)} />
      </div>
    </FormDrawer>
  );
}
