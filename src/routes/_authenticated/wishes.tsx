import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Check, Coins, ExternalLink, ImagePlus, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { FabSlot } from "@/components/budget/AppNav";
import { CoinJarCard, GoalCard } from "@/components/budget/Goals";
import { EmptyHint, Section } from "@/components/budget/Section";
import { TotalCard, TotalPill } from "@/components/budget/TotalCard";
import { TransferDrawer } from "@/components/budget/TransferDrawer";
import { GoalForm, GoalTopUp } from "@/components/budget/forms/GoalForm";
import { PRIORITY_LABELS, WishForm } from "@/components/budget/forms/WishForm";
import { Button } from "@/components/ui/button";
import { useDisplayCurrency } from "@/hooks/use-display-currency";
import { useEditor } from "@/hooks/use-editor";
import { useRates } from "@/hooks/use-rates";
import { goalsQuery, setWishDone, wishesQuery, type Goal, type GoalKind, type Wish } from "@/lib/data";
import { formatMoney, totalIn } from "@/lib/finance";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/wishes")({
  loader: ({ context }) =>
    Promise.all([context.queryClient.ensureQueryData(wishesQuery), context.queryClient.ensureQueryData(goalsQuery)]),
  head: () => ({
    meta: [
      { title: "Желания — Банк" },
      { name: "description", content: "Желания с фото, копилки на мечты и копилка монетками." },
      { property: "og:title", content: "Желания — Банк" },
      { property: "og:description", content: "Желания с фото, копилки на мечты и копилка монетками." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WishesPage,
});

const PRIORITY_STYLE: Record<1 | 2 | 3, string> = {
  1: "bg-expense-soft text-expense",
  2: "bg-accent text-accent-foreground",
  3: "bg-secondary text-muted-foreground",
};

function WishesPage() {
  const { data: wishes } = useSuspenseQuery(wishesQuery);
  const { data: goals } = useSuspenseQuery(goalsQuery);
  const { rates, note } = useRates();
  const [currency, chooseCurrency] = useDisplayCurrency();
  const editor = useEditor<Wish>();
  const goalEditor = useEditor<Goal>();
  const [goalKind, setGoalKind] = useState<GoalKind>("goal");
  const [topUp, setTopUp] = useState<Goal | null>(null);
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferSource, setTransferSource] = useState<string>();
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
  const banks = goals.filter((g) => g.kind === "goal");
  const jars = goals.filter((g) => g.kind === "coins");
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
  const saved = useMemo(
    () => (rates ? totalIn([...banks, ...jars].map((g) => ({ amount: g.saved_amount, currency: g.currency })), currency, rates) : null),
    [rates, banks, jars, currency],
  );

  const newGoal = (k: GoalKind) => {
    setGoalKind(k);
    goalEditor.openNew();
  };

  const checkBtn = (w: Wish, className?: string) => (
    <button
      type="button"
      aria-label={w.is_done ? "Вернуть в список" : "Отметить исполненным"}
      onClick={() => toggle.mutate(w)}
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-full border-2 transition-colors",
        w.is_done ? "border-income bg-income text-primary-foreground" : "border-input bg-card/90",
        className,
      )}
    >
      {w.is_done && <Check className="size-4" />}
    </button>
  );

  const card = (w: Wish) => (
    <li key={w.id} className="relative overflow-hidden rounded-3xl border bg-card shadow-card">
      <button type="button" onClick={() => editor.openEdit(w)} className="block w-full text-left">
        {w.image_url ? (
          <img src={w.image_url} alt={w.title} loading="lazy" className="aspect-square w-full object-cover" />
        ) : (
          <span className="flex aspect-square w-full flex-col items-center justify-center gap-2 bg-secondary text-muted-foreground">
            <ImagePlus className="size-8" /><span className="text-sm font-medium">Добавить фото</span>
          </span>
        )}
        <span className="block p-3">
          <span className="block [overflow-wrap:anywhere] text-sm font-semibold leading-snug">{w.title}</span>
          <span className="mt-1 block font-display text-base font-semibold">
            {w.price != null ? formatMoney(w.price, w.currency) : "—"}
          </span>
          <span className={cn("mt-1.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold", PRIORITY_STYLE[w.priority])}>
            {PRIORITY_LABELS[w.priority]}
          </span>
        </span>
      </button>
      {checkBtn(w, "absolute left-2 top-2")}
      {w.link && (
        <a
          href={w.link}
          target="_blank"
          rel="noreferrer noopener"
          aria-label="Открыть ссылку"
          className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-card/90 text-muted-foreground"
        >
          <ExternalLink className="size-4" />
        </a>
      )}
    </li>
  );

  const doneRow = (w: Wish) => (
    <li key={w.id} className="flex items-center gap-3 border-b px-4 py-3 last:border-b-0">
      {checkBtn(w)}
      <button type="button" onClick={() => editor.openEdit(w)} className="min-w-0 flex-1 text-left">
        <span className="block min-w-0 whitespace-normal [overflow-wrap:anywhere] font-semibold text-muted-foreground line-through">{w.title}</span>
      </button>
      <span className="font-semibold text-muted-foreground">{w.price != null ? formatMoney(w.price, w.currency) : "—"}</span>
    </li>
  );

  return (
    <main className="mt-5 grid grid-cols-1 gap-6">
      <TotalCard title="Желания на сумму" value={total} currency={currency} onCurrency={chooseCurrency} note={note}>
        <div className="grid grid-cols-3 gap-2">
          <TotalPill label="В списке" value={String(active.length)} />
          <TotalPill label="Исполнено" value={String(done.length)} />
          <TotalPill label="В копилках" value={saved != null ? formatMoney(saved, currency) : "…"} />
        </div>
      </TotalCard>

      <Section title="Хочу">
        {active.length === 0 ? (
          <EmptyHint text="Запишите, о чём мечтаете, и добавьте фото — так проще копить и не тратить на лишнее." />
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">{active.map(card)}</ul>
        )}
      </Section>

      {done.length > 0 && (
        <section>
          <Button variant="ghost" size="sm" onClick={() => setShowDone((v) => !v)}>
            {showDone ? "Скрыть исполненные" : `Исполненные (${done.length})`}
          </Button>
          {showDone && <ul className="mt-2 overflow-hidden rounded-3xl border bg-card/70">{done.map(doneRow)}</ul>}
        </section>
      )}

      <Section title="Копилки" onAdd={() => newGoal("goal")}>
        {banks.length === 0 ? (
          <EmptyHint text="Копите на отпуск, телефон или подарок — заведите первую копилку." />
        ) : (
          <div className="grid gap-3">
            {banks.map((g) => (
              <GoalCard key={g.id} goal={g} onEdit={() => goalEditor.openEdit(g)} onTopUp={() => setTopUp(g)} />
            ))}
          </div>
        )}
      </Section>

      <Section title="Копилка монетками" onAdd={jars.length === 0 ? () => newGoal("coins") : undefined}>
        {jars.length === 0 ? (
          <EmptyHint
            text="Откладываете монетки по 1 и 2 рубля? Нажимайте +1 или +2 — сумма посчитается сама."
            action={
              <Button size="sm" onClick={() => newGoal("coins")}>
                <Coins /> Завести копилку
              </Button>
            }
          />
        ) : (
          <div className="grid gap-3">
            {jars.map((g) => (
              <CoinJarCard
                key={g.id}
                goal={g}
                onEdit={() => goalEditor.openEdit(g)}
                onTransfer={() => {
                  setTransferSource(`goal:${g.id}`);
                  setTransferOpen(true);
                }}
              />
            ))}
          </div>
        )}
      </Section>

      <FabSlot>
        <Button variant="hero" size="lg" className="h-14 px-8" onClick={editor.openNew}>
          <Plus className="!size-5" /> Желание
        </Button>
      </FabSlot>

      <WishForm open={editor.open} onOpenChange={editor.setOpen} editing={editor.editing} defaultCurrency={currency} />
      <GoalForm open={goalEditor.open} onOpenChange={goalEditor.setOpen} editing={goalEditor.editing} defaultCurrency={currency} kind={goalKind} />
      <GoalTopUp goal={topUp} onOpenChange={(o) => !o && setTopUp(null)} />
      <TransferDrawer open={transferOpen} onOpenChange={setTransferOpen} initialSource={transferSource} />
    </main>
  );
}
