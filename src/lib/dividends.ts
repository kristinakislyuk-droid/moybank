import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesInsert } from "@/integrations/supabase/types";

export type StockDividend = Tables<"stock_dividends">;

export const dividendsQuery = queryOptions({
  queryKey: ["dividends"],
  queryFn: async (): Promise<StockDividend[]> => {
    const { data, error } = await supabase.from("stock_dividends").select("*").order("paid_on", { ascending: false }).order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((row) => ({ ...row, quantity: Number(row.quantity), per_share: Number(row.per_share), amount: Number(row.amount) }));
  },
});

export async function saveDividend(value: TablesInsert<"stock_dividends">, id?: string) {
  const { error } = await (id ? supabase.from("stock_dividends").update(value).eq("id", id) : supabase.from("stock_dividends").insert(value));
  if (error) throw error;
}

export async function deleteDividend(id: string) {
  const { error } = await supabase.from("stock_dividends").delete().eq("id", id);
  if (error) throw error;
}