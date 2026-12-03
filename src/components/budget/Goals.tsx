import { useMutation, useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { ru } from "date-fns/locale";
import { ArrowRightLeft, Coins, PiggyBank, Plus, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { setGoalSaved, type Goal } from "@/lib/data";
import { addCoin, formatMoney, goalProgress } from "@/lib/finance";

/** Progress card for a piggy bank or the safety cushion. */
export function GoalCard({ goal: g, onEdit, onTopUp }: { goal: Goal; onEdit: () => void; onTopUp: () => void }) {
  const p = goalProgress(g.saved_amount, g.target_amount);
  const Icon = g.kind === "cushion" ? ShieldCheck : PiggyBank;
  return (
    <div className="rounded-3xl border bg-card p-4 shadow-card">
      <button type="button" className="flex w-full items-start gap-3 text-left" onClick={onEdit}>
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-accent text-accent-foreground">
          <Icon className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block min-w-0 whitespace-normal [overflow-wrap:anywhere] font-semibold">{g.name}</span>
          <span className="block text-sm text-muted-foreground">
            {formatMoney(g.saved_amount, g.currency)} из {formatMoney(g.target_amount, g.currency)}
          </span>
        </span>
        <span className="font-display text-lg font-semibold">{Math.round(p * 100)}%</span>
      </button>
      <div className="mt-3 h-2.5 rounded-full bg-muted">
        <div className="h-full rounded-full bg-income transition-all" style={{ width: `${Math.max(p * 100, 2)}%` }} />
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">
          {p >= 1
            ? "Цель достигнута 🎉"
            : g.deadline
              ? `до ${format(parseISO(g.deadline), "d MMMM yyyy", { locale: ru })}`
              : `осталось ${formatMoney(g.target_amount - g.saved_amount, g.currency)}`}
        </span>
        <Button size="sm" variant="secondary" onClick={onTopUp}>
          <Plus /> Пополнить
        </Button>
      </div>
    </div>
  );
}

/** Coin jar: one tap adds a 1 or 2 ruble coin. */
export function CoinJarCard({ goal: g, onEdit, onTransfer }: { goal: Goal; onEdit: () => void; onTransfer: () => void }) {
  const qc = useQueryClient();
  const add = useMutation({
    mutationFn: (coin: number) => setGoalSaved(g.id, addCoin(g.saved_amount, coin)),
    onMutate: async (coin) => {
      await qc.cancelQueries({ queryKey: ["goals"] });
      const prev = qc.getQueryData<Goal[]>(["goals"]);
      qc.setQueryData<Goal[]>(["goals"], (list) =>
        list?.map((x) => (x.id === g.id ? { ...x, saved_amount: addCoin(x.saved_amount, coin) } : x)),
      );
      return { prev };
    },
    onError: (_e, _c, ctx) => {
      if (ctx?.prev) qc.setQueryData(["goals"], ctx.prev);
      toast.error("Не удалось сохранить");
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: ["goals"] }),
  });
  const p = g.target_amount > 0 ? goalProgress(g.saved_amount, g.target_amount) : null;
  return (
    <div className="rounded-3xl border bg-card p-4 shadow-card">
      <button type="button" className="grid w-full grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-3 text-left" onClick={onEdit}>
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-accent text-accent-foreground">
          <Coins className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block min-w-0 whitespace-normal [overflow-wrap:anywhere] font-semibold">{g.name}</span>
          <span className="block text-xs text-muted-foreground">
            {p != null ? `цель ${formatMoney(g.target_amount, g.currency)} · ${Math.round(p * 100)}%` : "нажмите, чтобы изменить сумму"}
          </span>
        </span>
        <span className="col-span-2 min-w-0 font-display text-2xl font-semibold">{formatMoney(g.saved_amount, g.currency)}</span>
      </button>
      {p != null && (
        <div className="mt-3 h-2 rounded-full bg-muted">
          <div className="h-full rounded-full bg-income transition-all" style={{ width: `${Math.max(p * 100, 2)}%` }} />
        </div>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2">
        {[1, 2].map((coin) => (
          <Button key={coin} variant="secondary" size="lg" className="h-12 text-base" onClick={() => add.mutate(coin)}>
            +{coin} {g.currency === "BYN" ? "Br" : g.currency}
          </Button>
        ))}
        <Button variant="outline" className="col-span-2" onClick={onTransfer}>
          <ArrowRightLeft /> Перевести или потратить
        </Button>
      </div>
    </div>
  );
}
