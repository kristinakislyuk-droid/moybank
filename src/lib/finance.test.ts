import { describe, expect, it } from "vitest";
import { byCategory, convert, monthRange, shiftMonth, summarize, type Rates, type Txn } from "./finance";

// NBRB-style rates: BYN per one unit.
const rates: Rates = { BYN: 1, USD: 3, EUR: 3.3, RUB: 0.0365 };

const txn = (p: Partial<Txn>): Txn => ({
  id: Math.random().toString(),
  kind: "expense",
  amount: 0,
  currency: "BYN",
  category: "Другое",
  note: null,
  occurred_on: "2026-11-01",
  ...p,
});

describe("currency conversion", () => {
  it("converts USD into BYN by the bank rate", () => {
    expect(convert(10, "USD", "BYN", rates)).toBe(30);
  });

  it("converts BYN into USD by the bank rate", () => {
    expect(convert(30, "BYN", "USD", rates)).toBe(10);
  });
});

describe("monthly summary in one currency", () => {
  it("adds income and expenses from different currencies into the chosen currency", () => {
    const s = summarize(
      [
        txn({ kind: "income", amount: 1000, currency: "BYN" }),
        txn({ kind: "expense", amount: 50, currency: "USD" }),
        txn({ kind: "expense", amount: 1000, currency: "RUB" }),
      ],
      "BYN",
      rates,
    );
    expect(s).toEqual({ income: 1000, expense: 186.5, balance: 813.5 });
  });

  it("ranks expense categories by converted total", () => {
    const cats = byCategory(
      [
        txn({ category: "Кафе", amount: 20, currency: "USD" }),
        txn({ category: "Продукты", amount: 40, currency: "BYN" }),
      ],
      "expense",
      "BYN",
      rates,
    );
    expect(cats.map((c) => [c.category, c.total])).toEqual([
      ["Кафе", 60],
      ["Продукты", 40],
    ]);
  });
});

describe("months", () => {
  it("knows the last day of February in a non-leap year", () => {
    expect(monthRange("2026-02")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
  });

  it("moves from January back to December of the previous year", () => {
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });
});
