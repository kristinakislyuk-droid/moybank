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

// Bitcoin price in USD from public exchanges, trying a few sources in turn.
async function getBtcUsd(): Promise<number> {
  const sources: [string, (j: unknown) => number][] = [
    ["https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd", (j) => (j as { bitcoin: { usd: number } }).bitcoin.usd],
    ["https://api.coinbase.com/v2/prices/BTC-USD/spot", (j) => Number((j as { data: { amount: string } }).data.amount)],
    ["https://api.binance.com/api/v3/ticker/price?symbol=BTCUSDT", (j) => Number((j as { price: string }).price)],
  ];
  for (const [url, read] of sources) {
    try {
      const res = await fetch(url, { headers: { accept: "application/json" } });
      if (!res.ok) continue;
      const value = read(await res.json());
      if (Number.isFinite(value) && value > 0) return value;
    } catch (e) {
      console.error("BTC source failed", url, e);
    }
  }
  throw new Error("No BTC price source available");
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
    const usdRate = pick("USD");
    const btcUsd = await getBtcUsd();
    return {
      rates: { BYN: 1, USD: usdRate, EUR: pick("EUR"), RUB: pick("RUB"), BTC: btcUsd * usdRate },
      date: usd ? usd.Date.slice(0, 10) : null,
      error: null,
    };
  } catch (e) {
    console.error("Failed to load NBRB rates", e);
    return { rates: null, date: null, error: "Не удалось загрузить курсы валют" };
  }
});
