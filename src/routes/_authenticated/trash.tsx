import { useMutation, useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatMoney, isCurrency } from "@/lib/finance";
import { restoreDeletedRecord, snapshotOf, trashQuery } from "@/lib/trash";

export const Route = createFileRoute("/_authenticated/trash")({
  loader: ({ context }) => context.queryClient.ensureQueryData(trashQuery),
  head: () => ({ meta: [
    { title: "Корзина — Банк" },
    { name: "description", content: "Удалённые записи и категории с возможностью восстановления." },
    { property: "og:title", content: "Корзина — Банк" },
    { property: "og:description", content: "Удалённые записи и категории с возможностью восстановления." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: TrashPage,
});

const sections: Record<string, string> = { transactions: "Операция", categories: "Категория", planned_payments: "Планируемая трата", recurring_items: "Регулярный платёж", recurring_marks: "Отметка платежа", savings_goals: "Копилка", holdings: "Сбережения / инвестиции", wishes: "Желание", debts: "Долг", stocks: "Акции", stock_dividends: "Дивиденды", mining: "Майнинг", mining_entries: "Запись биткоина", kid_capital: "Капитал Мишки", projects: "Проект", project_entries: "Запись проекта" };

function TrashPage() {
  const { data: records } = useSuspenseQuery(trashQuery);
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const restore = useMutation({
    mutationFn: restoreDeletedRecord,
    onSuccess: async () => { await qc.invalidateQueries(); toast.success("Запись восстановлена"); },
    onError: (error) => {
      const message = typeof error === "object" && error != null && "message" in error ? String(error.message) : "";
      toast.error(message.includes("NOT_ENOUGH") ? "Для восстановления покупки не хватает денег Мишки" : message.includes("RELATED_RECORD_MISSING") ? "Сначала восстановите связанную запись" : message.includes("RECORD_ALREADY_EXISTS") || message.includes("duplicate") ? "Такая запись уже существует" : "Не удалось восстановить запись");
    },
  });
  const shown = records.filter((record) => {
    const row = snapshotOf(record);
    return [sections[record.table_name], row["title"], row["name"], row["person"], row["note"], row["category"], row["ticker"], row["stock_name"]].join(" ").toLocaleLowerCase("ru").includes(search.toLocaleLowerCase("ru"));
  });
  return <main className="mt-5 grid min-w-0 gap-5">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><h1 className="font-display text-2xl font-semibold">Корзина</h1><Button asChild variant="ghost" size="icon"><Link to="/settings" aria-label="Вернуться в настройки"><ArrowLeft /></Link></Button></div>
    <Input aria-label="Поиск в корзине" placeholder="Поиск записей и категорий" value={search} onChange={(e) => setSearch(e.target.value)} />
    {shown.length === 0 ? <div className="grid justify-items-center gap-3 py-10 text-center text-muted-foreground"><Trash2 className="size-8" /><p>{records.length === 0 ? "Корзина пуста" : "Ничего не найдено"}</p></div> : <ul className="grid gap-3">
      {shown.map((record) => {
        const row = snapshotOf(record);
        const title = String(row["title"] ?? row["name"] ?? row["stock_name"] ?? row["ticker"] ?? row["person"] ?? row["note"] ?? row["category"] ?? sections[record.table_name] ?? "Запись");
        const amount = Number(row["amount_exact"] ?? row["amount"] ?? row["btc"] ?? row["saved_amount"] ?? row["price"]);
        const currency = record.table_name === "stock_dividends" ? "RUB" : record.table_name === "mining_entries" ? "BTC" : row["currency"];
        return <li key={record.id} className="grid min-w-0 gap-3 rounded-lg border bg-card p-4">
          <div className="grid min-w-0 gap-1"><p className="text-xs text-muted-foreground">{record.table_name === "transactions" ? row["kind"] === "income" ? "Доход" : "Расход" : sections[record.table_name] ?? "Запись"}</p><h2 className="font-semibold">{title}</h2>{Number.isFinite(amount) && isCurrency(currency) && <p>{formatMoney(amount, currency)}</p>}{record.table_name === "transactions" && typeof row["occurred_on"] === "string" && <p className="text-sm text-muted-foreground">Дата операции: {row["occurred_on"].split("-").reverse().join(".")}</p>}<p className="text-xs text-muted-foreground">Удалено {new Intl.DateTimeFormat("ru-RU", { dateStyle: "short", timeStyle: "short" }).format(new Date(record.deleted_at))}</p></div>
          <Button variant="outline" onClick={() => restore.mutate(record.id)} disabled={restore.isPending}><RotateCcw />{restore.isPending && restore.variables === record.id ? "Восстанавливаю…" : "Восстановить"}</Button>
        </li>;
      })}
    </ul>}
  </main>;
}