import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowUpRight, Package, Pencil, Plus, Search, Truck } from "lucide-react";
import { ChinaPurchaseForm, ChinaShippingForm } from "@/components/budget/forms/ChinaForms";
import { TotalCard, TotalPill } from "@/components/budget/TotalCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useChinaRates } from "@/hooks/use-china-rates";
import { useDisplayCurrency } from "@/hooks/use-display-currency";
import { useEditor } from "@/hooks/use-editor";
import { chinaPurchasesQuery, chinaSettingsQuery, type ChinaPurchase } from "@/lib/china";
import { chinaLedgerSummary, chinaPurchaseSummary, formatChinaMoney, formatMoney } from "@/lib/finance";

export const Route = createFileRoute("/_authenticated/china")({
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(chinaPurchasesQuery), context.queryClient.ensureQueryData(chinaSettingsQuery)]),
  head: () => ({ meta: [
    { title: "Китай — покупки и экономия · Банк" },
    { name: "description", content: "Покупки из Китая, доставка через Москву по весу и сравнение с ценами в Беларуси." },
    { property: "og:title", content: "Китай — покупки и экономия · Банк" },
    { property: "og:description", content: "Учёт покупок, двух участков доставки и общей экономии." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: ChinaPage,
});

function ChinaPage() {
  const { data: purchases } = useSuspenseQuery(chinaPurchasesQuery);
  const { data: settings } = useSuspenseQuery(chinaSettingsQuery);
  const { rates, note } = useChinaRates();
  const [currency, chooseCurrency] = useDisplayCurrency();
  const editor = useEditor<ChinaPurchase>();
  const [shippingOpen, setShippingOpen] = useState(false);
  const [search, setSearch] = useState("");
  const totals = chinaLedgerSummary(purchases, currency, rates);
  const shown = purchases.filter((p) => `${p.name} ${p.note ?? ""}`.toLocaleLowerCase("ru").includes(search.toLocaleLowerCase("ru")));
  const money = (n: number | null) => n == null ? "Нет курса" : formatMoney(n, currency);
  return <main className="mt-5 grid min-w-0 gap-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="font-display text-2xl font-semibold">Китай</h1><Button variant="outline" onClick={() => setShippingOpen(true)}><Truck /> Тарифы доставки</Button></div>
    <TotalCard title={totals.savings != null && totals.savings < 0 ? "Общая переплата" : "Общая экономия"} value={purchases.length === 0 ? 0 : totals.savings == null ? null : Math.abs(totals.savings)} missingLabel="Нет сравнения" currency={currency} onCurrency={chooseCurrency} note={note}><div className="grid grid-cols-2 gap-2"><TotalPill label="Покупки с доставкой" value={money(totals.total)} /><TotalPill label="Доставка" value={money(totals.shipping)} /></div><p className="mt-3 text-xs text-ink-muted">Сравнено: {totals.compared} из {purchases.length}{totals.missing > 0 ? ` · Без цены РБ или курса: ${totals.missing}` : ""}</p>{purchases.length === 0 && <p className="mt-1 text-xs text-ink-muted">Покупок пока нет</p>}</TotalCard>
    <section className="grid gap-2 border-y py-3 text-sm"><h2 className="font-semibold">Доставка через Москву</h2>{settings ? <dl className="grid gap-2 sm:grid-cols-2"><div><dt className="text-muted-foreground">Китай → Москва</dt><dd>{formatChinaMoney(settings.china_rate, "USD")} / кг</dd></div><div><dt className="text-muted-foreground">Москва → Беларусь</dt><dd>{formatChinaMoney(settings.belarus_rate, "USD")} / кг</dd></div></dl> : <p className="text-muted-foreground">Тарифы не заданы</p>}</section>
    <Button onClick={editor.openNew}><Plus /> Добавить покупку</Button>
    {purchases.length > 0 && <div className="relative"><Search className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" /><Input aria-label="Найти покупку" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Найти покупку" className="pl-9" /></div>}
    {shown.length === 0 ? <div className="grid justify-items-center gap-3 py-8 text-muted-foreground"><Package className="size-9" /><p>{search ? "Покупки не найдены" : "Покупок пока нет"}</p></div> : <ul className="grid gap-3">{shown.map((item) => {
      const result = chinaPurchaseSummary(item, currency, rates);
      return <li key={item.id} className="grid min-w-0 gap-3 rounded-lg border bg-card p-4"><div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2"><div><h2 className="font-semibold">{item.name}</h2><p className="mt-1 text-xs text-muted-foreground">{new Intl.DateTimeFormat("ru-RU").format(new Date(`${item.occurred_on}T12:00:00`))} · {item.quantity} шт. · {new Intl.NumberFormat("ru-RU").format(item.weight_kg)} кг</p></div><Button variant="ghost" size="icon" aria-label={`Изменить покупку ${item.name}`} onClick={() => editor.openEdit(item)}><Pencil /></Button></div><dl className="grid gap-2 text-sm"><Value label="Купила за" value={formatChinaMoney(item.purchase_amount, item.purchase_currency)} /><Value label="Китай → Москва" value={money(result.chinaShipping)} /><Value label="Москва → Беларусь" value={money(result.belarusShipping)} /><Value label="Всего с доставкой" value={money(result.total)} /><Value label="Цена в РБ за 1 шт." value={item.belarus_unit_price == null ? "Не указана" : formatChinaMoney(item.belarus_unit_price, item.comparison_currency)} /><div className="flex flex-wrap justify-between gap-2 border-t pt-2 font-semibold"><dt>{result.savings != null && result.savings < 0 ? "Переплата" : "Экономия"}</dt><dd className={result.savings != null && result.savings < 0 ? "text-expense" : "text-income"}>{result.savings == null ? "Нет сравнения" : formatMoney(Math.abs(result.savings), currency)}</dd></div></dl>{item.note && <p className="text-sm text-muted-foreground">{item.note}</p>}<div className="flex flex-wrap gap-2">{item.product_url && <ProductLink url={item.product_url} label="Товар в Китае" />}{item.comparison_url && <ProductLink url={item.comparison_url} label="Цена в Беларуси" />}</div></li>;
    })}</ul>}
    <ChinaPurchaseForm open={editor.open} onOpenChange={editor.setOpen} editing={editor.editing} settings={settings} />
    <ChinaShippingForm open={shippingOpen} onOpenChange={setShippingOpen} settings={settings} />
  </main>;
}
function Value({ label, value }: { label: string; value: string }) { return <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted-foreground">{label}</dt><dd>{value}</dd></div>; }
function ProductLink({ url, label }: { url: string; label: string }) {
  try { if (!["http:", "https:"].includes(new URL(url).protocol)) return null; } catch { return null; }
  return <Button asChild variant="outline" size="sm"><a href={url} target="_blank" rel="noopener noreferrer">{label}<ArrowUpRight className="size-4" /></a></Button>;
}