export const MOEX_REFRESH_MS = 15_000;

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

function rows(table: IssTable | undefined): Record<string, string | number | null>[] {
  if (!table) return [];
  return table.data.map((row) => Object.fromEntries(table.columns.map((column, index) => [column, row[index] ?? null])));
}

const positive = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null);

/** Converts the public MOEX ISS response into quotes, including the previous close outside trading hours. */
export function parseMoexQuotes(json: { securities?: IssTable; marketdata?: IssTable }): Record<string, Quote> {
  const market = new Map(rows(json.marketdata).map((row) => [String(row["SECID"] ?? ""), row]));
  const quotes: Record<string, Quote> = {};
  for (const security of rows(json.securities)) {
    const ticker = String(security["SECID"] ?? "");
    if (!ticker) continue;
    const quote = market.get(ticker);
    quotes[ticker] = {
      ticker,
      name: String(security["SHORTNAME"] ?? ticker),
      price:
        positive(quote?.["LAST"]) ??
        positive(quote?.["LCURRENTPRICE"]) ??
        positive(quote?.["MARKETPRICE"]) ??
        positive(security["PREVPRICE"]),
      time: typeof quote?.["UPDATETIME"] === "string" ? quote["UPDATETIME"] : null,
    };
  }
  return quotes;
}

