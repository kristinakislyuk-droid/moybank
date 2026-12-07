import { queryOptions, useQuery } from "@tanstack/react-query";
import { getChinaYuanRate } from "@/lib/china-rates.functions";
import { useRates } from "./use-rates";

export const chinaYuanQuery = queryOptions({ queryKey: ["china-yuan-rate"], queryFn: () => getChinaYuanRate(), staleTime: 3600000 });
export function useChinaRates() {
  const base = useRates();
  const { data } = useQuery(chinaYuanQuery);
  return { note: base.note, rates: { BYN: 1, ...base.rates, ...(data?.rate ? { CNY: data.rate } : {}) } };
}