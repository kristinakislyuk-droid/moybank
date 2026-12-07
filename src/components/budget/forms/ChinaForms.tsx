import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ChinaMoneyField } from "@/components/budget/ChinaMoneyField";
import { FormDrawer } from "@/components/budget/FormDrawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useChinaRates } from "@/hooks/use-china-rates";
import { chinaPurchaseSummary, formatMoney, parseChinaNumber, type ChinaCurrency } from "@/lib/finance";
import { chinaPurchaseSchema, deleteChinaPurchase, saveChinaPurchase, saveChinaSettings, type ChinaPurchase, type ChinaSettings } from "@/lib/china";
import { amountText, FormError, useFormMutation } from "./mutations";

const EMPTY = { name: "", date: "", quantity: "1", weight: "", purchase: "", china: "", belarus: "", comparison: "", productUrl: "", comparisonUrl: "", note: "" };
export function ChinaPurchaseForm({ open, onOpenChange, editing, settings }: { open: boolean; onOpenChange: (open: boolean) => void; editing: ChinaPurchase | null; settings: ChinaSettings | null }) {
  const [fields, setFields] = useState(EMPTY);
  const [purchaseCurrency, setPurchaseCurrency] = useState<ChinaCurrency>("CNY");
  const [comparisonCurrency, setComparisonCurrency] = useState<ChinaCurrency>("BYN");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { rates } = useChinaRates();
  const set = (key: keyof typeof EMPTY, value: string) => setFields((f) => ({ ...f, [key]: value }));
  useEffect(() => {
    if (!open) return;
    const now = new Date();
    setFields({ name: editing?.name ?? "", date: editing?.occurred_on ?? `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`, quantity: amountText(editing?.quantity ?? 1), weight: amountText(editing?.weight_kg), purchase: amountText(editing?.purchase_amount), china: amountText(editing?.china_rate ?? settings?.china_rate), belarus: amountText(editing?.belarus_rate ?? settings?.belarus_rate), comparison: amountText(editing?.belarus_unit_price), productUrl: editing?.product_url ?? "", comparisonUrl: editing?.comparison_url ?? "", note: editing?.note ?? "" });
    setPurchaseCurrency(editing?.purchase_currency ?? "CNY"); setComparisonCurrency(editing?.comparison_currency ?? "BYN"); setConfirmDelete(false);
  }, [open, editing, settings]);
  const draft = { name: fields.name, occurred_on: fields.date, quantity: parseChinaNumber(fields.quantity), weight_kg: parseChinaNumber(fields.weight), purchase_amount: parseChinaNumber(fields.purchase), purchase_currency: purchaseCurrency, china_rate: parseChinaNumber(fields.china), china_currency: "USD" as const, belarus_rate: parseChinaNumber(fields.belarus), belarus_currency: "USD" as const, belarus_unit_price: fields.comparison.trim() ? parseChinaNumber(fields.comparison) : null, comparison_currency: comparisonCurrency, product_url: fields.productUrl.trim() || null, comparison_url: fields.comparisonUrl.trim() || null, note: fields.note.trim() || null };
  const valid = chinaPurchaseSchema.safeParse(draft);
  const preview = valid.success ? chinaPurchaseSummary(valid.data, "BYN", rates) : null;
  const close = () => onOpenChange(false);
  const save = useFormMutation("china", async () => {
    if (draft.quantity == null || !Number.isInteger(draft.quantity) || draft.quantity <= 0) throw new FormError("Укажите целое количество товаров больше нуля");
    if (draft.weight_kg == null || draft.weight_kg <= 0) throw new FormError("Укажите вес покупки больше нуля");
    if (draft.purchase_amount == null || draft.purchase_amount <= 0) throw new FormError("Укажите сумму покупки больше нуля");
    if (draft.china_rate == null || draft.belarus_rate == null) throw new FormError("Укажите оба тарифа доставки в долларах за 1 кг");
    if (fields.comparison.trim() && parseChinaNumber(fields.comparison) == null) throw new FormError("Введите корректную цену в РБ");
    if (!valid.success) throw new FormError(valid.error.issues[0]?.message ?? "Проверьте суммы, вес и тарифы");
    await saveChinaPurchase(valid.data, editing?.id);
  }, "Покупка сохранена", close);
  const remove = useFormMutation("china", async () => { if (editing) await deleteChinaPurchase(editing.id); }, "Покупка удалена", close);
  const field = (key: keyof typeof EMPTY, label: string, type = "text") => <div className="grid gap-2"><Label htmlFor={`china-${key}`}>{label}</Label><Input id={`china-${key}`} type={type} value={fields[key]} onChange={(e) => set(key, e.target.value)} maxLength={type === "url" ? 2048 : 200} inputMode={["weight", "quantity", "china", "belarus"].includes(key) ? "decimal" : undefined} /></div>;
  return <FormDrawer open={open} onOpenChange={onOpenChange} title={editing ? "Изменить покупку" : "Покупка из Китая"} onSubmit={() => save.mutate()} saving={save.isPending} onDelete={editing ? () => setConfirmDelete(true) : undefined} deleting={remove.isPending}>
    <div className="grid gap-2"><Label htmlFor="china-name">Товар</Label><Textarea id="china-name" value={fields.name} onChange={(e) => set("name", e.target.value)} maxLength={200} rows={2} /></div>
    {field("productUrl", "Ссылка на товар в Китае", "url")}
    <div className="grid grid-cols-2 gap-3">{field("date", "Дата покупки", "date")}{field("quantity", "Количество, шт.")}</div>
    <ChinaMoneyField id="china-purchase" label="Сумма покупки, всего" value={fields.purchase} onChange={(v) => set("purchase", v)} currency={purchaseCurrency} onCurrency={setPurchaseCurrency} />
    <fieldset className="grid gap-4 border-y py-4"><legend className="font-semibold">Доставка</legend>{field("weight", "Вес всей покупки, кг")}<div className="grid gap-3 sm:grid-cols-2">{field("china", "Китай → Москва, $ за 1 кг")}{field("belarus", "Москва → Беларусь, $ за 1 кг")}</div>{preview?.shipping != null && <p className="font-semibold">Доставка: {formatMoney(preview.shipping, "BYN")}</p>}</fieldset>
    <ChinaMoneyField id="china-comparison" label="Цена в РБ за 1 шт. (необязательно)" value={fields.comparison} onChange={(v) => set("comparison", v)} currency={comparisonCurrency} onCurrency={setComparisonCurrency} />
    {field("comparisonUrl", "Ссылка на товар в Беларуси", "url")}
    <div className="grid gap-2"><Label htmlFor="china-note">Заметка</Label><Textarea id="china-note" rows={2} value={fields.note} onChange={(e) => set("note", e.target.value)} maxLength={1000} /></div>
    {preview?.total != null && <dl className="grid gap-2 border-y py-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><dt>Покупка с доставкой</dt><dd className="font-semibold">{formatMoney(preview.total, "BYN")}</dd></div>{preview.savings != null && <div className="flex flex-wrap justify-between gap-2"><dt>{preview.savings < 0 ? "Переплата" : "Экономия"}</dt><dd className={preview.savings < 0 ? "font-semibold text-expense" : "font-semibold text-income"}>{formatMoney(Math.abs(preview.savings), "BYN")}</dd></div>}</dl>}
    {confirmDelete && <div className="grid gap-2 border border-destructive p-3 text-sm"><p>Удалить эту покупку без возможности восстановления?</p><div className="flex flex-wrap gap-2"><DeleteActions onCancel={() => setConfirmDelete(false)} onConfirm={() => remove.mutate()} busy={remove.isPending} /></div></div>}
  </FormDrawer>;
}

function DeleteActions({ onCancel, onConfirm, busy }: { onCancel: () => void; onConfirm: () => void; busy: boolean }) {
  return <><Button type="button" variant="outline" onClick={onCancel}>Оставить</Button><Button type="button" variant="destructive" disabled={busy} onClick={onConfirm}>Удалить покупку</Button></>;
}

export function ChinaShippingForm({ open, onOpenChange, settings }: { open: boolean; onOpenChange: (open: boolean) => void; settings: ChinaSettings | null }) {
  const [china, setChina] = useState(""); const [belarus, setBelarus] = useState("");
  useEffect(() => { if (open) { setChina(amountText(settings?.china_rate)); setBelarus(amountText(settings?.belarus_rate)); } }, [open, settings]);
  const save = useFormMutation("china", async () => {
    const c = parseChinaNumber(china), b = parseChinaNumber(belarus);
    if (c == null || b == null) throw new FormError("Укажите оба тарифа в долларах за 1 кг");
    await saveChinaSettings({ china_rate: c, belarus_rate: b, china_currency: "USD", belarus_currency: "USD" });
  }, "Тарифы сохранены", () => onOpenChange(false));
  return <FormDrawer open={open} onOpenChange={onOpenChange} title="Тарифы новых покупок" onSubmit={() => save.mutate()} saving={save.isPending}><div className="grid gap-2"><Label htmlFor="shipping-china">Китай → Москва, $ за 1 кг</Label><Input id="shipping-china" inputMode="decimal" value={china} onChange={(e) => setChina(e.target.value)} /></div><div className="grid gap-2"><Label htmlFor="shipping-belarus">Москва → Беларусь, $ за 1 кг</Label><Input id="shipping-belarus" inputMode="decimal" value={belarus} onChange={(e) => setBelarus(e.target.value)} /></div></FormDrawer>;
}