import { useQuery } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { CATEGORIES, categoryIcon } from "@/lib/categories";
import { categoriesQuery } from "@/lib/data";
import type { TxnKind } from "@/lib/finance";

/** Built-in plus the owner's own categories, and an icon lookup that knows both. */
export function useCategories() {
  const { data: custom = [] } = useQuery(categoriesQuery);
  const iconMap = useMemo(() => new Map(custom.map((c) => [c.name, c.icon])), [custom]);
  const list = useCallback(
    (kind: TxnKind) => {
      const own = custom.filter((c) => c.kind === kind).map((c) => c.name);
      const base = CATEGORIES[kind].filter((c) => c !== "Другое");
      return [...base, ...own.filter((n) => !base.includes(n)), "Другое"];
    },
    [custom],
  );
  const iconFor = useCallback((name: string) => categoryIcon(name, iconMap), [iconMap]);
  return { custom, list, iconFor };
}
