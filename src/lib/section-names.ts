import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const sectionNamesQuery = queryOptions({ queryKey: ["section-names"], queryFn: async () => {
  const { data, error } = await supabase.from("section_settings").select("mining_title, stocks_title").maybeSingle();
  if (error) throw error;
  return data ?? { mining_title: "Майнинг биткоина", stocks_title: "Акции Мосбиржи" };
} });

export async function renameSection(section: "mining" | "stocks", name: string) {
  const { error } = await supabase.rpc("rename_investment_section", { p_section: section, p_name: name.trim() });
  if (error) throw error;
}