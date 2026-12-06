import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { isCurrency, monthRange, shiftMonth, type Txn } from "./finance";

export function analyticsTransactionsQuery(month: string) {
  return queryOptions({ queryKey: ["analytics", month], queryFn: async (): Promise<Txn[]> => {
    const from = monthRange(shiftMonth(month, -5)).from;
    const to = monthRange(month).to;
    const rows: Txn[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await supabase.from("transactions").select("id,kind,amount_exact,amount,currency,category,note,occurred_on").gte("occurred_on", from).lte("occurred_on", to).order("occurred_on").order("id").range(offset, offset + 999);
      if (error) throw error;
      for (const row of data ?? []) rows.push({ id: row.id, kind: row.kind === "income" ? "income" : "expense", amount: Number(row.amount_exact ?? row.amount), currency: isCurrency(row.currency) ? row.currency : "BYN", category: row.category, note: row.note, occurred_on: row.occurred_on });
      if ((data?.length ?? 0) < 1000) break;
    }
    return rows;
  } });
}