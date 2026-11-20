import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Check, ExternalLink, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { FabSlot } from "@/components/budget/AppNav";
import { EmptyHint, Section } from "@/components/budget/Section";
import { TotalCard, TotalPill } from "@/components/budget/TotalCard";
import { PRIORITY_LABELS, WishForm } from "@/components/budget/forms/WishForm";
import { Button } from "@/components/ui/button";
import { useDisplayCurrency } from "@/hooks/use-display-currency";
import { useEditor } from "@/hooks/use-editor";
import { useRates } from "@/hooks/use-rates";
import { setWishDone, wishesQuery, type Wish } from "@/lib/data";
import { formatMoney, totalIn } from "@/lib/finance";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/wishes")({
  loader: ({ context }) => context.queryClient.ensureQueryData(wishesQuery),
  head: () => ({
    meta: [
      { title: "Желания — Банк" },
      { name: "description", content: "Список желаний с ценами и важностью." },
      { property: "og:title", content: "Желания — Банк" },
      { property: "og:description", content: "Список желаний с ценами и важностью." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WishesPage,
});

const PRIORITY_STYLE: Record<1 | 2 | 3, string> = {
  1: "bg-expense-soft text-expense",
  2: "bg-accent/60 text-accent-foreground",
  3: "bg-secondary text-muted-foreground",
};

function WishesPage() {
  const { data: wishes } = useSuspenseQuery(wishesQuery);
  const { rates, note } = useRates();
  const [currency, chooseCurrency] = useDisplayCurrency();
  const editor = useEditor<Wish>();
  const [showDone, setShowDone] = useState(false);
  const qc = useQueryClient();

  const toggle = useMutation({
    mutationFn: (w: Wish) => setWishDone(w.id, !w.is_done),
    onSuccess: (_d, w) => {
      void qc.invalidateQueries({ queryKey: ["wishes"] });
      toast.success(w.is_done ? "Вернула в список" : "Желание исполнено ✨");
    },
    onError: () => toast.error("Не удалось сохранить"),
  });

  const active = wishes.filter((w) => !w.is_done);
  const done = wishes.filter((w) => w.is_done);
  const total = useMemo(
    () =>
      rates
        ? totalIn(
            active.filter((w) => w.price != null).map((w) => ({ amount: w.price ?? 0, currency: w.currency })),
            currency,
            rates,
          )
        : null,
    [rates, active, currency],
  );

  const row = (w: Wish) => (
    <li key={w.id} className="flex items-center gap-3 border-b px-4 py-3 last:border-b-0">
      <button
        type="button"
        aria-label={w.is_done ? "Вернуть в список" : "Отметить исполненным"}
        onClick={() => toggle.mutate(w)}
        className={cn(
          "grid size-7 shrink-0 place-items-center rounded-full border-2 transition-colors",
          w.is_done ? "border-income bg-income text-primary-foreground" : "border-input",
        )}
      >
        {w.is_done && <Check className="size-4" />}
      </button>
      <button type="button" onClick={() => editor.openEdit(w)} className="min-w-0 flex-1 text-left">
        <span className={cn("block truncate font-semibold", w.is_done && "text-muted-foreground line-through")}>{w.title}</span>
        {!w.is_done && (
          <span className={cn("mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold", PRIORITY_STYLE[w.priority])}>
            {PRIORITY_LABELS[w.priority]}
          </span>
        )}
      </button>
      {w.link && (
        <a href={w.link} target="_blank" rel="noreferrer noopener" aria-label="Открыть ссылку" className="text-muted-foreground">
          <ExternalLink className="size-4" />
        </a>
      )}
      <span className={cn("font-semibold", w.is_done && "text-muted-foreground")}>
        {w.price != null ? formatMoney(w.price, w.currency) : "—"}
      </span>
    </li>
  );

  return (
    <main className="mt-5 grid grid-cols-1 gap-6">
      <TotalCard title="Желания на сумму" value={total} currency={currency} onCurrency={chooseCurrency} note={note}>
        <div className="grid grid-cols-2 gap-2.5">
          <TotalPill label="В списке" value={String(active.length)} />
          <TotalPill label="Исполнено" value={String(done.length)} />
        </div>
      </TotalCard>

      <Section title="Хочу">
        {active.length === 0 ? (
          <EmptyHint text="Запишите, о чём мечтаете, — так проще копить и не тратить на лишнее." />
        ) : (
          <ul className="overflow-hidden rounded-3xl border bg-card shadow-card">{active.map(row)}</ul>
        )}
      </Section>

      {done.length > 0 && (
        <section>
          <Button variant="ghost" size="sm" onClick={() => setShowDone((v) => !v)}>
            {showDone ? "Скрыть исполненные" : `Исполненные (${done.length})`}
          </Button>
          {showDone && <ul className="mt-2 overflow-hidden rounded-3xl border bg-card/70">{done.map(row)}</ul>}
        </section>
      )}

      <FabSlot>
        <Button variant="hero" size="lg" className="h-14 px-8" onClick={editor.openNew}>
          <Plus className="!size-5" /> Желание
        </Button>
      </FabSlot>

      <WishForm open={editor.open} onOpenChange={editor.setOpen} editing={editor.editing} defaultCurrency={currency} />
    </main>
  );
}
