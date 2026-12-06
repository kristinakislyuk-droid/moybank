import { supabase } from "@/integrations/supabase/client";

export async function purchaseStock(value: { ticker: string; name: string; quantity: number; price: number; sourceKind: "goal" | "holding"; sourceId: string; debit: number; category: string; date: string; plannedId?: string }) {
  const { error } = await supabase.rpc("purchase_stock", { p_ticker: value.ticker, p_name: value.name, p_quantity: value.quantity, p_price: value.price, p_source_kind: value.sourceKind, p_source_id: value.sourceId, p_debit: value.debit, p_category: value.category, p_date: value.date, ...(value.plannedId ? { p_planned_id: value.plannedId } : {}) });
  if (error) throw error;
}