import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { CHINA_CURRENCIES, isChinaCurrency, type ChinaPurchaseMath } from "./finance";

export type ChinaPurchase = Omit<Tables<"china_purchases">, keyof ChinaPurchaseMath> & ChinaPurchaseMath;
export type ChinaSettings = Tables<"china_settings">;
const currency = z.enum(CHINA_CURRENCIES);
const link = z.string().max(2048).refine((s) => { try { const u = new URL(s); return ["https:", "http:"].includes(u.protocol) && !u.username && !u.password; } catch { return false; } }, "Укажите полную ссылку http или https").nullable();
export const chinaPurchaseSchema = z.object({
  name: z.string().trim().min(1, "Введите название").max(200),
  occurred_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Укажите дату"),
  quantity: z.number().int().positive("Количество должно быть больше нуля"),
  weight_kg: z.number().finite().positive("Укажите вес больше нуля"),
  purchase_amount: z.number().finite().positive("Введите сумму покупки"), purchase_currency: currency,
  china_rate: z.number().finite().nonnegative(), china_currency: currency,
  belarus_rate: z.number().finite().nonnegative(), belarus_currency: currency,
  belarus_unit_price: z.number().finite().nonnegative().nullable(), comparison_currency: currency,
  product_url: link, comparison_url: link, note: z.string().max(1000).nullable(),
});
export const chinaSettingsSchema = z.object({ china_rate: z.number().finite().nonnegative(), china_currency: currency, belarus_rate: z.number().finite().nonnegative(), belarus_currency: currency });
export const chinaPurchasesQuery = queryOptions({ queryKey: ["china", "purchases"], queryFn: async (): Promise<ChinaPurchase[]> => {
  const { data, error } = await supabase.from("china_purchases").select("*").order("occurred_on", { ascending: false }).order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => ({ ...row,
    purchase_currency: isChinaCurrency(row.purchase_currency) ? row.purchase_currency : "CNY",
    china_currency: isChinaCurrency(row.china_currency) ? row.china_currency : "USD",
    belarus_currency: isChinaCurrency(row.belarus_currency) ? row.belarus_currency : "USD",
    comparison_currency: isChinaCurrency(row.comparison_currency) ? row.comparison_currency : "BYN",
  }));
} });
export const chinaSettingsQuery = queryOptions({ queryKey: ["china", "settings"], queryFn: async () => {
  const { data, error } = await supabase.from("china_settings").select("*").maybeSingle();
  if (error) throw error; return data;
} });
export async function saveChinaPurchase(value: z.input<typeof chinaPurchaseSchema>, id?: string) {
  const row = chinaPurchaseSchema.parse(value);
  const { error } = await (id ? supabase.from("china_purchases").update(row).eq("id", id) : supabase.from("china_purchases").insert(row));
  if (error) throw error;
}
export async function deleteChinaPurchase(id: string) {
  const { error } = await supabase.from("china_purchases").delete().eq("id", id); if (error) throw error;
}
export async function saveChinaSettings(value: z.input<typeof chinaSettingsSchema>) {
  const { error } = await supabase.from("china_settings").upsert(chinaSettingsSchema.parse(value), { onConflict: "user_id" }); if (error) throw error;
}