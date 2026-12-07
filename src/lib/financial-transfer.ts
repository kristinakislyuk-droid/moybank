import { supabase } from "@/integrations/supabase/client";
import type { Currency, Rates } from "@/lib/finance";
import type { TransferAccountKind, TransferTarget } from "@/lib/transfer";

const EMPTY_ID = "00000000-0000-0000-0000-000000000000";
export async function moveFinancialMoney(value: {
  sourceKind: TransferAccountKind; sourceId: string; sourceCurrency: Currency;
  target: TransferTarget; amount: number; rates: Rates | null; salePrice?: number;
  date: string; note: string; category: string; person?: string; interest?: number;
  stock?: { ticker: string; name: string | null; quantity: number; price: number; plannedId?: string };
}) {
  const { error } = await supabase.rpc("move_financial_money", {
    p_source_kind: value.sourceKind,
    p_source_id: value.sourceKind === "kid" ? EMPTY_ID : value.sourceId,
    p_source_currency: value.sourceCurrency,
    p_destination_kind: value.target.kind,
    p_destination_id: value.target.id ?? EMPTY_ID,
    p_amount: value.amount,
    p_source_rate: value.rates?.[value.sourceCurrency] ?? 1,
    p_destination_rate: value.rates?.[value.target.currency] ?? 1,
    p_btc_rate: value.rates?.BTC ?? 0,
    p_sale_price: value.salePrice ?? 0,
    p_date: value.date, p_note: value.note, p_category: value.category,
    ...(value.person ? { p_person: value.person } : {}),
    ...(value.interest != null ? { p_interest: value.interest } : {}),
    ...(value.stock ? { p_ticker: value.stock.ticker, p_stock_name: value.stock.name ?? value.stock.ticker, p_stock_qty: value.stock.quantity, p_stock_price: value.stock.price, ...(value.stock.plannedId ? { p_planned_id: value.stock.plannedId } : {}) } : {}),
  });
  if (error) throw error;
}