import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export interface Quote {
  ticker: string;
  name: string;
  price: number | null;
  time: string | null;
}

export interface QuotesResult {
  quotes: Record<string, Quote>;
  error: string | null;
}

type IssTable = { columns: string[]; data: (string | number | null)[][] };

function rows(t: IssTable | undefined): Record<string, string | number | null>[] {
  if (!t) return [];
  return t.data.map((r) => Object.fromEntries(t.columns.map((c, i) => [c, r[i] ?? null])));
}

const num = (v: unknown) => (typeof v === "number" && v > 0 ? v : null);

// Live prices of Moscow Exchange shares (main board TQBR), in rubles. Public data, no key.
export const getMoexQuotes = createServerFn({ method: "GET" })
  .inputValidator((input) =>
    z.object({ tickers: z.array(z.string().regex(/^[A-Z0-9]{1,12}$/)).max(60) }).parse(input),
  )
  .handler(async ({ data }): Promise<QuotesResult> => {
    if (data.tickers.length === 0) return { quotes: {}, error: null };
    try {
      const url =
        "https://iss.moex.com/iss/engines/stock/markets/shares/boards/TQBR/securities.json" +
        `?securities=${data.tickers.join(",")}&iss.meta=off&iss.only=securities,marketdata` +
        "&securities.columns=SECID,SHORTNAME,PREVPRICE&marketdata.columns=SECID,LAST,LCURRENTPRICE,MARKETPRICE,UPDATETIME";
      const res = await fetch(url, { headers: { accept: "application/json" } });
      if (!res.ok) throw new Error(`MOEX responded ${res.status}`);
      const json = (await res.json()) as { securities?: IssTable; marketdata?: IssTable };
      const market = new Map(rows(json.marketdata).map((r) => [String(r["SECID"]), r]));
      const quotes: Record<string, Quote> = {};
      for (const s of rows(json.securities)) {
        const ticker = String(s["SECID"]);
        const m = market.get(ticker);
        quotes[ticker] = {
          ticker,
          name: String(s["SHORTNAME"] ?? ticker),
          price: num(m?.["LAST"]) ?? num(m?.["LCURRENTPRICE"]) ?? num(m?.["MARKETPRICE"]) ?? num(s["PREVPRICE"]),
          time: typeof m?.["UPDATETIME"] === "string" ? (m["UPDATETIME"] as string) : null,
        };
      }
      return { quotes, error: null };
    } catch (e) {
      console.error("Failed to load MOEX quotes", e);
      return { quotes: {}, error: "Не удалось загрузить цены Мосбиржи" };
    }
  });
