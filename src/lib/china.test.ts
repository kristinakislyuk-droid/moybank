import { describe, expect, it } from "vitest";
import { chinaLedgerSummary, chinaPurchaseSummary, parseChinaNumber, type ChinaPurchaseMath } from "./finance";
import { chinaPurchaseSchema } from "./china";
const rates = { BYN: 1, USD: 3, RUB: 0.03, CNY: 0.4 };
const item: ChinaPurchaseMath = { quantity: 2, weight_kg: 3, purchase_amount: 100, purchase_currency: "CNY", china_rate: 5, china_currency: "USD", belarus_rate: 2, belarus_currency: "USD", belarus_unit_price: 100, comparison_currency: "BYN" };
describe("China purchase costs", () => {
  it("charges both shipping legs once for the total purchased weight", () => {
    const result = chinaPurchaseSummary(item, "BYN", rates);
    expect(result.chinaShipping).toBe(45); expect(result.belarusShipping).toBe(18); expect(result.total).toBe(103);
  });
  it("keeps both shipping tariffs in dollars per kilogram", () => {
    const result = chinaPurchaseSchema.parse({ ...item, name: "Товар", occurred_on: "2026-12-07", product_url: null, comparison_url: null, note: null });
    expect(result.china_currency).toBe("USD"); expect(result.belarus_currency).toBe("USD");
  });
  it("compares the full quantity against the Belarus unit price", () => {
    const result = chinaPurchaseSummary(item, "BYN", rates);
    expect(result.comparison).toBe(200); expect(result.savings).toBe(97);
  });
  it("sums actual savings and preserves a loss", () => {
    expect(chinaLedgerSummary([item, { ...item, belarus_unit_price: 40 }], "BYN", rates).savings).toBe(74);
    expect(chinaPurchaseSummary({ ...item, belarus_unit_price: 40 }, "BYN", rates).savings).toBe(-23);
  });
  it("does not count an unknown Belarus price as savings", () => {
    const result = chinaLedgerSummary([item, { ...item, belarus_unit_price: null }], "BYN", rates);
    expect(result.savings).toBe(97); expect(result.missing).toBe(1); expect(result.total).toBe(206);
  });
  it("never substitutes a fake yuan rate", () => {
    expect(chinaPurchaseSummary(item, "BYN", { BYN: 1, USD: 3 }).total).toBeNull();
    expect(chinaPurchaseSummary(item, "BYN", { BYN: 1, USD: 3 }).savings).toBeNull();
  });
  it("accepts fractional kilograms and rejects negative or missing values", () => {
    expect(parseChinaNumber("1,25")).toBe(1.25); expect(parseChinaNumber("-1")).toBeNull(); expect(parseChinaNumber("")).toBeNull();
  });
  it("rejects unsafe product links before saving", () => {
    expect(chinaPurchaseSchema.safeParse({ ...item, name: "Товар", occurred_on: "2026-12-07", product_url: "javascript:alert(1)", comparison_url: null, note: null }).success).toBe(false);
  });
});