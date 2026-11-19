import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { isCurrency, monthRange, type Currency, type Txn, type TxnKind } from "./finance";
import { getRates } from "./rates.functions";

export function transactionsQuery(month: string) {
  return queryOptions({
    queryKey: ["transactions", month],
    queryFn: async (): Promise<Txn[]> => {
      const { from, to } = monthRange(month);
      const { data, error } = await supabase
        .from("transactions")
        .select("id, kind, amount, currency, category, note, occurred_on")
        .gte("occurred_on", from)
        .lte("occurred_on", to)
        .order("occurred_on", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).map((r) => ({
        ...r,
        amount: Number(r.amount),
        kind: r.kind as TxnKind,
        currency: isCurrency(r.currency) ? r.currency : "BYN",
      }));
    },
  });
}

export const ratesQuery = queryOptions({
  queryKey: ["rates"],
  queryFn: () => getRates(),
  staleTime: 60 * 60 * 1000,
});

export interface TxnInput {
  kind: TxnKind;
  amount: number;
  currency: Currency;
  category: string;
  note: string | null;
  occurred_on: string;
}

export async function saveTransaction(input: TxnInput, id?: string) {
  const query = id
    ? supabase.from("transactions").update(input).eq("id", id)
    : supabase.from("transactions").insert(input);
  const { error } = await query;
  if (error) throw error;
}

export async function deleteTransaction(id: string) {
  const { error } = await supabase.from("transactions").delete().eq("id", id);
  if (error) throw error;
}
