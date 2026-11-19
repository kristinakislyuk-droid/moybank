import { useCallback, useEffect, useState } from "react";
import { DEFAULT_CURRENCY, isCurrency, type Currency } from "@/lib/finance";

const KEY = "budget.displayCurrency";

/** Currency all totals are shown in; remembered on this device. */
export function useDisplayCurrency() {
  const [currency, setCurrency] = useState<Currency>(DEFAULT_CURRENCY);

  useEffect(() => {
    const saved = window.localStorage.getItem(KEY);
    if (isCurrency(saved)) setCurrency(saved);
  }, []);

  const choose = useCallback((c: Currency) => {
    setCurrency(c);
    window.localStorage.setItem(KEY, c);
  }, []);

  return [currency, choose] as const;
}
