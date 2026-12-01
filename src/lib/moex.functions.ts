import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { parseMoexQuotes, type QuotesResult } from "./moex";

// Live prices of Moscow Exchange shares (main board TQBR), in rubles. Public data, no key.
// HTTPS is preferred; plain HTTP is only a fallback for public quotes in restricted preview networks.
export const getMoexQuotes = createServerFn({ method: "GET" })
  .inputValidator((input) =>
    z.object({ tickers: z.array(z.string().regex(/^[A-Z0-9]{1,12}$/)).max(60) }).parse(input),
  )
  .handler(async ({ data }): Promise<QuotesResult> => {
    if (data.tickers.length === 0) return { quotes: {}, error: null };
    const path =
      "/iss/engines/stock/markets/shares/boards/TQBR/securities.json" +
      `?securities=${data.tickers.join(",")}&iss.meta=off&iss.only=securities,marketdata` +
      "&securities.columns=SECID,SHORTNAME,PREVPRICE&marketdata.columns=SECID,LAST,LCURRENTPRICE,MARKETPRICE,UPDATETIME";
    for (const protocol of ["https", "http"] as const) {
      try {
        const response = await fetch(`${protocol}://iss.moex.com${path}`, {
          headers: { accept: "application/json" },
          cache: "no-store",
        });
        if (!response.ok) throw new Error(`MOEX responded ${response.status}`);
        return { quotes: parseMoexQuotes(await response.json()), error: null };
      } catch (error) {
        console.error(`Failed to load MOEX quotes over ${protocol}`, error);
      }
    }
    return { quotes: {}, error: "Мосбиржа временно недоступна" };
  });
