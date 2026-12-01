import { describe, expect, it } from "vitest";
import { parseMoexQuotes } from "./moex";

const response = {
  securities: {
    columns: ["SECID", "SHORTNAME", "PREVPRICE"],
    data: [
      ["SBER", "Сбербанк", 287.71],
      ["GAZP", "ГАЗПРОМ ао", 101.8],
      ["PLZL", "Полюс", 2000],
    ],
  },
  marketdata: {
    columns: ["SECID", "LAST", "LCURRENTPRICE", "MARKETPRICE", "UPDATETIME"],
    data: [
      ["SBER", 286.59, 286.69, 287.25, "11:03:34"],
      ["GAZP", null, 101.23, 102.61, "11:03:34"],
    ],
  },
};

describe("MOEX quotes", () => {
  it("uses the live last trade price for the current position value", () => {
    const quotes = parseMoexQuotes(response);
    expect(quotes["SBER"]).toEqual({ ticker: "SBER", name: "Сбербанк", price: 286.59, time: "11:03:34" });
  });

  it("uses the current indicative price when there is no last trade", () => {
    expect(parseMoexQuotes(response)["GAZP"]?.price).toBe(101.23);
  });

  it("uses the previous close outside trading hours instead of losing the price", () => {
    expect(parseMoexQuotes(response)["PLZL"]?.price).toBe(2000);
  });
});
