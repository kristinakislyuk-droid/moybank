import { describe, expect, it } from "vitest";
import {
  byCategory,
  convert,
  goalProgress,
  investmentReturn,
  investmentIncome,
  investmentPrincipalAndIncome,
  kidDisplayBuckets,
  kidLoanTotal,
  kidTotalCapital,
  miningInvested,
  monthlyAnalytics,
  debtAnalytics,
  projectAnalytics,
  investmentAnalytics,
  projectSummary,
  stockPurchaseDebit,
  miningReturnAvailable,
  positionValue,
  monthRange,
  parseAmount,
  parseTransferAmount,
  shiftMonth,
  summarize,
  totalIn,
  type Rates,
  type Txn,
} from "./finance";

// NBRB-style rates: BYN per one unit.
const rates: Rates = { BYN: 1, USD: 3, EUR: 3.3, RUB: 0.0365, BTC: 180000 };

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

describe("bitcoin", () => {
  it("converts 0.001 BTC into BYN", () => {
    expect(convert(0.001, "BTC", "BYN", rates)).toBe(180);
  });

  it("keeps satoshi precision when parsing a bitcoin amount", () => {
    expect(parseAmount("0,00012345", "BTC")).toBe(0.00012345);
  });

  it("rounds fiat input to kopecks", () => {
    expect(parseAmount("1 234,567", "BYN")).toBe(1234.57);
  });

  it("rejects zero and garbage", () => {
    expect(parseAmount("0", "BYN")).toBeNull();
    expect(parseAmount("abc", "USD")).toBeNull();
  });
});

describe("savings", () => {
  it("rejects a transfer larger than the source balance", () => {
    expect(parseTransferAmount("12,01", "BYN", 12)).toBeNull();
    expect(parseTransferAmount("12", "BYN", 12)).toBe(12);
  });
  it("adds savings in different currencies into one total", () => {
    expect(
      totalIn(
        [
          { amount: 100, currency: "USD" },
          { amount: 0.01, currency: "BTC" },
          { amount: 200, currency: "BYN" },
        ],
        "BYN",
        rates,
      ),
    ).toBe(2300);
  });

  it("caps piggy bank progress at 100%", () => {
    expect(goalProgress(150, 100)).toBe(1);
    expect(goalProgress(25, 100)).toBe(0.25);
  });

  it("computes investment profit relative to what was invested", () => {
    expect(investmentReturn(1200, 1000)).toEqual({ profit: 200, pct: 0.2 });
    expect(investmentReturn(1200, null)).toBeNull();
  });
});

describe("Moscow Exchange stocks", () => {
  it("values a position as shares times the current price in rubles", () => {
    expect(positionValue(10, 294.11)).toBe(2941.1);
  });

  it("has no value while the price is unknown", () => {
    expect(positionValue(10, null)).toBeNull();
  });
});

describe("investment income", () => {
  const base = { invested: 1000, interest_pct: 10, payout_amount: null, yield_period: "once" as const, yield_periods: 1, received_income: 0, currency: "BYN" as const };
  it("tracks business interest separately from the invested principal", () => {
    expect(investmentIncome(base)).toEqual({ accrued: 100, received: 0, owed: 100 });
    expect(investmentPrincipalAndIncome(base)).toBe(1100);
  });
  it("monthly simple interest accrues over entered months without compounding", () => {
    expect(investmentIncome({ ...base, yield_period: "month", yield_periods: 3, received_income: 50 })).toEqual({ accrued: 300, received: 50, owed: 250 });
  });
  it("yearly interest supports part of a year", () => {
    expect(investmentIncome({ ...base, yield_period: "year", yield_periods: 0.5 })?.owed).toBe(50);
  });
  it("car rental uses a fixed payment rather than interest on the car value", () => {
    expect(investmentIncome({ ...base, invested: null, interest_pct: null, payout_amount: 500, yield_period: "month", yield_periods: 2, received_income: 300 })).toEqual({ accrued: 1000, received: 300, owed: 700 });
    expect(investmentPrincipalAndIncome({ ...base, interest_pct: null, payout_amount: 500 })).toBeNull();
  });
  it("paid income cannot create a negative amount owed", () => {
    expect(investmentIncome({ ...base, received_income: 150 })?.owed).toBe(0);
  });
  it("old investments have no contractual yield", () => {
    expect(investmentIncome({ ...base, interest_pct: null })).toBeNull();
  });
  it("one-time interest is charged only once regardless of the period count", () => {
    expect(investmentIncome({ ...base, yield_periods: 12 })?.accrued).toBe(100);
  });
});

import { addCoin, debtTotal, kidCapital, kidAvailable, miningStats, planSummary, miningBalance, validDebtDates } from "./finance";

describe("new rules", () => {
  it("debt diagrams include interest and remove returned loans from the repayment month", () => {
    const debt = { amount: 1000, currency: "BYN" as const, interest_pct: 10, direction: "owed_to_me" as const, issued_on: "2026-11-01", returned_on: "2026-12-02", is_settled: true };
    const result = debtAnalytics([debt, { ...debt, direction: "i_owe", amount: 100, interest_pct: null, returned_on: null, is_settled: false }], "2026-12", "BYN", rates);
    expect(result.current).toEqual({ owed: 100, receivable: 0 });
    expect(result.series.at(-2)).toEqual({ month: "2026-11", owed: 100, receivable: 1100 });
    expect(result.series.at(-1)).toEqual({ month: "2026-12", owed: 100, receivable: 0 });
  });
  it("undated debts remain in current totals without inventing historical balances", () => {
    const result = debtAnalytics([{ amount: 50, currency: "USD", interest_pct: null, direction: "i_owe", issued_on: null, returned_on: null, is_settled: false }], "2026-12", "BYN", rates);
    expect(result.current.owed).toBe(150);
    expect(result.undated).toBe(1);
    expect(result.series.every((row) => row.owed === 0)).toBe(true);
  });
  it("project trends retain opening investments and exclude future income", () => {
    const rows = projectAnalytics([{ amount: 1000, currency: "BYN", kind: "investment", occurred_on: "2026-01-01" }, { amount: 500, currency: "USD", kind: "income", occurred_on: "2026-12-01" }, { amount: 900, currency: "BYN", kind: "income", occurred_on: "2027-01-01" }], "2026-12", "BYN", rates);
    expect(rows.at(0)?.cumulativeProfit).toBe(-1000);
    expect(rows.at(-1)).toEqual({ month: "2026-12", invested: 0, received: 1500, profit: 1500, cumulativeProfit: 500 });
  });
  it("investment diagrams preserve missing quotes and value only held bitcoin", () => {
    const rows = investmentAnalytics([], [{ ticker: "SBER", quantity: 10, avg_price: 300 }], [{ invested_usd: 500, purchased_usd: 180, mined_btc: 0.01, withdrawn_btc: 0.004, returned_btc: 0.002, purchased_btc: 0.003 }], {}, "USD", rates);
    expect(rows.at(1)?.value).toBeNull();
    expect(rows.at(2)).toEqual({ name: "Биткоин / майнинг", invested: 680, value: 660, owed: 0 });
  });
  it("buying bitcoin increases holdings and cost without changing mining production", () => {
    expect(miningBalance(0.01, 0.004, 0.002, 0.003)).toBe(0.011);
    expect(miningInvested(500, 180)).toBe(680);
  });
  it("outstanding child loans are shown separately while total capital retains the lent money", () => {
    const entries = [{ amount: 1059, currency: "BYN" as const, usd_amount: null }, { amount: -200, currency: "BYN" as const, usd_amount: null }];
    const loans = [{ amount: 200, currency: "BYN" as const, returned_on: null }, { amount: 100, currency: "BYN" as const, returned_on: "2026-12-06" }];
    expect(kidLoanTotal(loans, "BYN", rates)).toBe(200);
    expect(kidTotalCapital(entries, loans, "BYN", rates)).toBe(1059);
    expect(kidDisplayBuckets(entries).notConverted).toEqual([{ amount: 859, currency: "BYN" }]);
  });
  it("child dollar loans are subtracted from the dollar bucket rather than the non-dollar bucket", () => {
    expect(kidDisplayBuckets([{ amount: 1059, currency: "BYN", usd_amount: 353 }, { amount: -100, currency: "USD", usd_amount: null }])).toEqual({ notConverted: [], usd: 253 });
  });
  it("project earnings minus investments show profit or loss in one currency", () => {
    expect(projectSummary([{ kind: "investment", amount: 1000, currency: "BYN" }, { kind: "income", amount: 500, currency: "USD" }], "BYN", rates)).toEqual({ invested: 1000, received: 1500, profit: 500 });
    expect(projectSummary([{ kind: "investment", amount: 1000, currency: "BYN" }, { kind: "income", amount: 300, currency: "BYN" }], "BYN", rates).profit).toBe(-700);
  });
  it("analytics keeps six months including empty months and converts income and expense", () => {
    const series = monthlyAnalytics([txn({ kind: "income", amount: 10, currency: "USD", occurred_on: "2026-12-06" }), txn({ amount: 5, occurred_on: "2026-12-06" })], "2026-12", "BYN", rates);
    expect(series).toHaveLength(6);
    expect(series[0]).toEqual({ month: "2026-07", income: 0, expense: 0, balance: 0 });
    expect(series[5]).toEqual({ month: "2026-12", income: 30, expense: 5, balance: 25 });
  });
  it("stock purchase debit converts ruble cost into the chosen account currency", () => {
    expect(stockPurchaseDebit(10, 300, "RUB", null)).toBe(3000);
    expect(stockPurchaseDebit(10, 300, "BYN", rates)).toBe(109.5);
    expect(stockPurchaseDebit(10, 300, "BYN", null)).toBeNull();
  });
  it("returned bitcoin restores balance without increasing lifetime production", () => {
    expect(miningBalance(0.01, 0.004, 0.002)).toBe(0.008);
    expect(miningReturnAvailable(0.004, 0.002)).toBe(0.002);
    expect(parseTransferAmount("0.00200001", "BTC", miningReturnAvailable(0.004, 0.002))).toBeNull();
  });
  it("a child loan reduces available capital until the money is returned", () => {
    const deposit = { amount: 1059, currency: "BYN" as const, usd_amount: null };
    const loan = { amount: -200, currency: "BYN" as const, usd_amount: null };
    expect(kidAvailable([deposit, loan], "BYN")).toBe(859);
    expect(kidAvailable([deposit, loan, { ...loan, amount: 200 }], "BYN")).toBe(1059);
    expect(parseTransferAmount("860", "BYN", kidAvailable([deposit, loan], "BYN"))).toBeNull();
  });
  it("child loans can use converted dollars without affecting BYN", () => {
    const entries = [{ amount: 1059, currency: "BYN" as const, usd_amount: 353 }, { amount: -100, currency: "USD" as const, usd_amount: null }];
    expect(kidAvailable(entries, "USD")).toBe(253);
    expect(kidAvailable(entries, "BYN")).toBe(0);
  });
  it("child bitcoin loans retain satoshi precision in available funds", () => {
    expect(kidAvailable([{ amount: 0.001, currency: "BTC", usd_amount: null }, { amount: -0.0001, currency: "BTC", usd_amount: null }], "BTC")).toBe(0.0009);
  });
  it("the current price of one mined bitcoin is the BTC rate divided by the USD rate", () => {
    expect(convert(1, "BTC", "USD", rates)).toBe(60000);
  });
  it("purchases with Mishka money reduce his capital in the spent currency", () => {
    const capital = kidCapital([{ amount: 1059, currency: "BYN", usd_amount: null }, { amount: -59, currency: "BYN", usd_amount: null }]);
    expect(capital.notConverted).toEqual([{ currency: "BYN", amount: 1000 }]);
  });
  it("withdrawn mining bitcoin is removed from the held amount without erasing production", () => {
    expect(miningBalance(0.01, 0.004)).toBe(0.006);
    expect(miningStats(500, miningBalance(0.01, 0.004), rates).valueUsd).toBe(360);
  });
  it("repayment cannot precede the date the money was borrowed", () => {
    expect(validDebtDates("2026-12-02", "2026-12-01")).toBe(false);
    expect(validDebtDates("2026-11-01", "2026-12-02")).toBe(true);
  });
  it("debt of 1000 at 10% must be returned as 1100", () => {
    expect(debtTotal(1000, 10)).toBe(1100);
  });
  it("debt without interest is returned as is", () => {
    expect(debtTotal(500, null)).toBe(500);
  });
  it("mining: 0.01 BTC at 60000 $ is worth 600 $, 100 $ profit on 500 $ invested", () => {
    // BTC 180000 BYN / USD 3 BYN = 60000 $
    const s = miningStats(500, 0.01, rates);
    expect(s.valueUsd).toBe(600);
    expect(s.profitUsd).toBe(100);
    expect(s.pct).toBeCloseTo(0.2);
  });
  it("Mishka capital keeps 1059 Br until exchanged, then counts dollars", () => {
    const c = kidCapital([
      { amount: 1059, currency: "BYN", usd_amount: null },
      { amount: 1059, currency: "BYN", usd_amount: 353 },
    ]);
    expect(c.notConverted).toEqual([{ currency: "BYN", amount: 1059 }]);
    expect(c.usd).toBe(353);
  });
  it("month plan shows planned, paid and left", () => {
    const s = planSummary(
      [
        { amount: 300, currency: "BYN", is_paid: true },
        { amount: 100, currency: "USD", is_paid: false },
      ],
      "BYN",
      rates,
    );
    expect(s).toEqual({ planned: 600, paid: 300, left: 300 });
  });
  it("coin jar adds 1 or 2 rubles", () => {
    expect(addCoin(10, 1)).toBe(11);
    expect(addCoin(11, 2)).toBe(13);
  });
});
