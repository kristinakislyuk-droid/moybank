import { createServerFn } from "@tanstack/react-start";
import type { Rates } from "./finance";

export interface RatesResult {
  rates: Rates | null;
  date: string | null;
  error: string | null;
}

interface NbrbRate {
  Cur_Abbreviation: string;
  Cur_Scale: number;
  Cur_OfficialRate: number;
  Date: string;
}

// Official daily rates of the National Bank of Belarus (BYN per unit). Public data, no key.
export const getRates = createServerFn({ method: "GET" }).handler(async (): Promise<RatesResult> => {
  try {
    const res = await fetch("https://api.nbrb.by/exrates/rates?periodicity=0", {
      headers: { accept: "application/json" },
    });
    if (!res.ok) throw new Error(`NBRB responded ${res.status}`);
    const list = (await res.json()) as NbrbRate[];
    const pick = (code: string) => {
      const r = list.find((x) => x.Cur_Abbreviation === code);
      if (!r) throw new Error(`Missing ${code}`);
      return r.Cur_OfficialRate / r.Cur_Scale;
    };
    const usd = list.find((x) => x.Cur_Abbreviation === "USD");
    return {
      rates: { BYN: 1, USD: pick("USD"), EUR: pick("EUR"), RUB: pick("RUB") },
      date: usd ? usd.Date.slice(0, 10) : null,
      error: null,
    };
  } catch (e) {
    console.error("Failed to load NBRB rates", e);
    return { rates: null, date: null, error: "Не удалось загрузить курсы валют" };
  }
});
