import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { format, isBefore, parseISO, startOfToday } from "date-fns";
import { ru } from "date-fns/locale";
import { Check, Plus, Undo2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { FabSlot } from "@/components/budget/AppNav";
import { Segmented } from "@/components/budget/FormDrawer";
import { EmptyHint } from "@/components/budget/Section";
import { TotalCard, TotalPill } from "@/components/budget/TotalCard";
import { DebtForm } from "@/components/budget/forms/DebtForm";
import { DebtReturnForm } from "@/components/budget/forms/DebtReturnForm";
import { Button } from "@/components/ui/button";
import { useDisplayCurrency } from "@/hooks/use-display-currency";
import { useEditor } from "@/hooks/use-editor";
import { useRates } from "@/hooks/use-rates";
import { debtsQuery, setDebtSettled, type Debt, type DebtDirection } from "@/lib/data";
import { debtTotal, formatMoney, totalIn } from "@/lib/finance";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/debts")({
  loader: ({ context }) => context.queryClient.ensureQueryData(debtsQuery),
  head: () => ({
    meta: [
      { title: "Долги — Банк" },
      { name: "description", content: "Кто должен мне и кому должна я." },
      { property: "og:title", content: "Долги — Банк" },
      { property: "og:description", content: "Кто должен мне и кому должна я." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DebtsPage,
});

function DebtsPage() {
  const { data: debts } = useSuspenseQuery(debtsQuery);
  const { rates, note } = useRates();
  const [currency, chooseCurrency] = useDisplayCurrency();
  const [tab, setTab] = useState<DebtDirection>("owed_to_me");
  const [showClosed, setShowClosed] = useState(false);
  const [returning, setReturning] = useState<Debt | null>(null);
  const editor = useEditor<Debt>();
  const qc = useQueryClient();

  const settle = useMutation({
    mutationFn: (d: Debt) => setDebtSettled(d.id, null),
    onSuccess: (_x, d) => {
      void qc.invalidateQueries({ queryKey: ["debts"] });
      toast.success(d.is_settled ? "Долг снова открыт" : "Долг закрыт");
    },
    onError: () => toast.error("Не удалось сохранить"),
  });

  const open = debts.filter((d) => !d.is_settled);
  const totals = useMemo(() => {
    if (!rates) return null;
    const withInterest = (d: Debt) => ({ amount: debtTotal(d.amount, d.interest_pct), currency: d.currency });
    const toMe = totalIn(open.filter((d) => d.direction === "owed_to_me").map(withInterest), currency, rates);
    const iOwe = totalIn(open.filter((d) => d.direction === "i_owe").map(withInterest), currency, rates);
    return { toMe, iOwe, net: toMe - iOwe };
  }, [rates, open, currency]);

  const list = open.filter((d) => d.direction === tab);
  const closed = debts.filter((d) => d.is_settled && d.direction === tab);
  const today = startOfToday();

  const row = (d: Debt) => {
    const overdue = !d.is_settled && d.due_date != null && isBefore(parseISO(d.due_date), today);
    return (
      <li key={d.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-b px-4 py-3 last:border-b-0">
        <button type="button" onClick={() => editor.openEdit(d)} className="min-w-0 flex-1 text-left">
          <span className={cn("block min-w-0 whitespace-normal [overflow-wrap:anywhere] font-semibold", d.is_settled && "text-muted-foreground line-through")}>{d.person}</span>
          <span className={cn("block min-w-0 whitespace-normal [overflow-wrap:anywhere] text-xs", overdue ? "font-semibold text-expense" : "text-muted-foreground")}>
            {d.due_date
              ? `${overdue ? "просрочено · " : "до "}${format(parseISO(d.due_date), "d MMMM", { locale: ru })}`
              : "без срока"}
            {d.note ? ` · ${d.note}` : ""}
          </span>
          {d.issued_on && <span className="block text-xs text-muted-foreground">Выдано: {format(parseISO(d.issued_on), "d MMMM yyyy", { locale: ru })}</span>}
          {d.returned_on && <span className="block text-xs text-income">Возвращено: {format(parseISO(d.returned_on), "d MMMM yyyy", { locale: ru })}</span>}
        </button>
        <span className="col-start-1 row-start-2 min-w-0">
          <span
            className={cn(
              "block font-semibold",
              d.is_settled ? "text-muted-foreground" : d.direction === "owed_to_me" ? "text-income" : "text-expense",
            )}
          >
            {formatMoney(debtTotal(d.amount, d.interest_pct), d.currency)}
          </span>
          {d.interest_pct != null && d.interest_pct > 0 && (
            <span className="block text-[11px] text-muted-foreground">
              {formatMoney(d.amount, d.currency)} + {String(d.interest_pct).replace(".", ",")}%
            </span>
          )}
        </span>
        <Button
          variant="outline"
          size="icon"
          className="col-start-2 row-span-2 row-start-1 shrink-0"
          aria-label={d.is_settled ? "Открыть снова" : d.direction === "owed_to_me" ? "Мне вернули" : "Я вернула"}
          onClick={() => d.is_settled ? settle.mutate(d) : setReturning(d)}
        >
          {d.is_settled ? <Undo2 /> : <Check />}
        </Button>
      </li>
    );
  };

  return (
    <main className="mt-5 grid grid-cols-1 gap-6">
      <TotalCard
        title={totals && totals.net < 0 ? "Итого я должна" : "Итого в мою пользу"}
        value={totals ? Math.abs(totals.net) : null}
        currency={currency}
        onCurrency={chooseCurrency}
        note={note}
      >
        <div className="grid grid-cols-2 gap-2.5">
          <TotalPill label="Мне должны" value={totals ? `+${formatMoney(totals.toMe, currency)}` : "…"} />
          <TotalPill label="Я должна" value={totals ? `−${formatMoney(totals.iOwe, currency)}` : "…"} />
        </div>
      </TotalCard>

      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "owed_to_me", label: "Мне должны", activeClass: "bg-income text-primary-foreground" },
          { value: "i_owe", label: "Я должна", activeClass: "bg-expense text-primary-foreground" },
        ]}
      />

      {list.length === 0 ? (
        <EmptyHint text={tab === "owed_to_me" ? "Никто не должен — или запишите, кому давали в долг." : "Долгов нет — так держать!"} />
      ) : (
        <ul className="overflow-hidden rounded-3xl border bg-card shadow-card animate-rise">{list.map(row)}</ul>
      )}

      {closed.length > 0 && (
        <section>
          <Button variant="ghost" size="sm" onClick={() => setShowClosed((v) => !v)}>
            {showClosed ? "Скрыть закрытые" : `Закрытые (${closed.length})`}
          </Button>
          {showClosed && <ul className="mt-2 overflow-hidden rounded-3xl border bg-card/70">{closed.map(row)}</ul>}
        </section>
      )}

      <FabSlot>
        <Button variant="hero" size="lg" className="h-14 px-8" onClick={editor.openNew}>
          <Plus className="!size-5" /> Долг
        </Button>
      </FabSlot>

      <DebtForm
        open={editor.open}
        onOpenChange={editor.setOpen}
        editing={editor.editing}
        defaultDirection={tab}
        defaultCurrency={currency}
      />
      <DebtReturnForm debt={returning} onOpenChange={(open) => { if (!open) setReturning(null); }} />
    </main>
  );
}
