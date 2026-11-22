import { useEffect, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { resizeImage } from "@/lib/image";
import { AmountField } from "@/components/budget/AmountField";
import { FormDrawer, Segmented } from "@/components/budget/FormDrawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { deleteWishPhoto, removeRow, saveWish, uploadWishPhoto, type Wish } from "@/lib/data";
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
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    try {
      const blob = await resizeImage(file, 1200, 0.85);
      setPhoto(blob);
      setPreview(URL.createObjectURL(blob));
      setRemovePhoto(false);
    } catch {
      setPhoto(file);
      setPreview(URL.createObjectURL(file));
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  useEffect(() => {
    if (!open) return;
    setTitle(editing?.title ?? "");
    setPrice(amountText(editing?.price));
    setCurrency(editing?.currency ?? defaultCurrency);
    setPriority(String(editing?.priority ?? 2) as "1" | "2" | "3");
    setLink(editing?.link ?? "");
    setPhoto(null);
    setPreview(editing?.image_url ?? null);
    setRemovePhoto(false);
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
      const old = editing?.image_path ?? null;
      let image_path = old;
      if (photo) image_path = await uploadWishPhoto(photo);
      else if (removePhoto) image_path = null;
      await saveWish(
        { title: title.trim(), price: p, currency, priority: Number(priority), link: safeLink(link), image_path },
        editing?.id,
      );
      if (old && old !== image_path) void deleteWishPhoto(old);
    },
    editing ? "Желание обновлено" : "Желание добавлено",
    close,
  );
  const del = useFormMutation(
    "wishes",
    async () => {
      await removeRow("wishes", editing!.id);
      if (editing?.image_path) void deleteWishPhoto(editing.image_path);
    },
    "Желание удалено",
    close,
  );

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
        <Label>Фото</Label>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" aria-label="Выбрать фото" onChange={(e) => void pickPhoto(e.target.files?.[0])} />
        {preview ? (
          <div className="relative overflow-hidden rounded-2xl border bg-card">
            <img src={preview} alt="Фото желания" className="aspect-[4/3] w-full object-cover" />
            <div className="absolute right-2 top-2 flex gap-2">
              <Button type="button" size="sm" variant="secondary" onClick={() => fileRef.current?.click()}>
                Заменить
              </Button>
              <Button
                type="button"
                size="icon"
                variant="secondary"
                aria-label="Убрать фото"
                className="size-9"
                onClick={() => {
                  setPhoto(null);
                  setPreview(null);
                  setRemovePhoto(true);
                }}
              >
                <X />
              </Button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex h-24 items-center justify-center gap-2 rounded-2xl border border-dashed bg-card text-sm font-medium text-muted-foreground"
          >
            <ImagePlus className="size-5" /> Добавить фото
          </button>
        )}
      </div>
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
