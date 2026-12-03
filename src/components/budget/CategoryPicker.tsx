import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCategories } from "@/hooks/use-categories";
import { ICON_CHOICES } from "@/lib/categories";
import { saveCategory } from "@/lib/data";
import type { TxnKind } from "@/lib/finance";
import { cn } from "@/lib/utils";

/** Category tiles plus an inline form to create a category with its own icon. */
export function CategoryPicker({ kind, value, onChange }: { kind: TxnKind; value: string; onChange: (c: string) => void }) {
  const { list, iconFor } = useCategories();
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("tag");

  const add = useMutation({
    mutationFn: async () => {
      const n = name.trim();
      if (!n) throw new Error("name");
      if (list(kind).includes(n)) throw new Error("dup");
      await saveCategory({ kind, name: n, icon });
      return n;
    },
    onSuccess: async (n) => {
      await qc.invalidateQueries({ queryKey: ["categories"] });
      onChange(n);
      setAdding(false);
      setName("");
      setIcon("tag");
      toast.success("Категория добавлена");
    },
    onError: (e) =>
      toast.error(e instanceof Error && e.message === "name" ? "Назовите категорию" : e instanceof Error && e.message === "dup" ? "Такая категория уже есть" : "Не удалось сохранить"),
  });

  return (
    <div className="grid min-w-0 grid-cols-1 gap-2">
      <Label>Категория</Label>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {list(kind).map((c) => {
          const Icon = iconFor(c);
          const active = value === c;
          return (
            <button
              key={c}
              type="button"
              onClick={() => onChange(c)}
              aria-pressed={active}
              className={cn(
                "flex min-w-0 flex-col items-center gap-1.5 rounded-2xl border px-1 py-3 text-xs font-medium transition-colors",
                active ? "border-primary bg-accent text-accent-foreground" : "bg-card text-muted-foreground",
              )}
            >
              <Icon className="size-5" />
              <span className="w-full min-w-0 whitespace-normal [overflow-wrap:anywhere] text-center">{c}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          aria-expanded={adding}
          className="flex flex-col items-center gap-1.5 rounded-2xl border border-dashed px-1 py-3 text-xs font-medium text-muted-foreground"
        >
          {adding ? <X className="size-5" /> : <Plus className="size-5" />}
          {adding ? "Отмена" : "Своя"}
        </button>
      </div>

      {adding && (
        <div className="grid gap-3 rounded-2xl border bg-card p-3 animate-rise">
          <Input
            aria-label="Название категории"
            className="h-11 rounded-xl"
            placeholder="Например, Кружки Мишки"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={30}
          />
          <div className="grid grid-cols-8 gap-1.5" role="radiogroup" aria-label="Иконка">
            {Object.entries(ICON_CHOICES).map(([key, Icon]) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={icon === key}
                aria-label={key}
                onClick={() => setIcon(key)}
                className={cn(
                  "grid aspect-square place-items-center rounded-xl border transition-colors",
                  icon === key ? "border-primary bg-accent text-accent-foreground" : "text-muted-foreground",
                )}
              >
                <Icon className="size-[18px]" />
              </button>
            ))}
          </div>
          <Button type="button" onClick={() => add.mutate()} disabled={add.isPending}>
            {add.isPending ? "Сохраняю…" : "Добавить категорию"}
          </Button>
        </div>
      )}
    </div>
  );
}
