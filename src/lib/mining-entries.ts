import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type MiningEntry = Omit<Tables<"mining_entries">, "kind"> & { kind: "add" | "buy" | "withdraw" | "return" };
export const MINING_KIND = { add: "Добыча", buy: "Покупка", withdraw: "Снятие", return: "Возврат" };
export const miningEntriesQuery = queryOptions({ queryKey: ["mining-entries"], queryFn: async (): Promise<MiningEntry[]> => {
  const { data, error } = await supabase.from("mining_entries").select("*").order("occurred_on", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((entry) => ({ ...entry, kind: entry.kind === "buy" || entry.kind === "withdraw" || entry.kind === "return" ? entry.kind : "add", btc: Number(entry.btc), price_usd: entry.price_usd == null ? null : Number(entry.price_usd), usd_amount: Number(entry.usd_amount) }));
} });

export async function writeMiningEntry(value: { id?: string; miningId: string; kind: MiningEntry["kind"]; btc: number; price: number | null; usd: number | null; date: string | null; note: string; deleting?: boolean }) {
  const { error } = await supabase.rpc("write_mining_entry", { ...(value.id ? { p_id: value.id } : {}), p_mining_id: value.miningId, p_delete: value.deleting ?? false, p_kind: value.kind, p_btc: value.btc, ...(value.price != null ? { p_price: value.price } : {}), ...(value.usd != null ? { p_usd: value.usd } : {}), ...(value.date ? { p_date: value.date } : {}), p_note: value.note });
  if (error) throw error;
}