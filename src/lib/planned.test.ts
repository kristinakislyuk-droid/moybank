import { describe, expect, it } from "vitest";
import { plannedCopies, stockPaymentCandidates } from "./planned";

const items = [
  { id: "utilities", title: "Коммуналка", amount: 150, currency: "BYN" as const, category: "Жильё", month: "2026-12", is_paid: true },
  { id: "stocks", title: "Акции", amount: 3000, currency: "RUB" as const, category: "Инвестиции", month: "2026-12", is_paid: false },
];

describe("planned payments", () => {
  it("copies only selected payments into a future month", () => {
    expect(plannedCopies(items, ["utilities"], "2027-01")).toEqual([{ month: "2027-01", title: "Коммуналка", amount: 150, currency: "BYN", category: "Жильё", is_paid: false, transaction_id: null }]);
  });
  it("does not duplicate a selected payment or copy anything when none is selected", () => {
    expect(plannedCopies(items, ["stocks", "stocks"], "2027-01")).toHaveLength(1);
    expect(plannedCopies(items, [], "2027-01")).toEqual([]);
  });
  it("stock purchases can pay only an unpaid matching category in their purchase month", () => {
    expect(stockPaymentCandidates(items, "Инвестиции", "2026-12").map((p) => p.id)).toEqual(["stocks"]);
    expect(stockPaymentCandidates(items, "Жильё", "2026-12")).toEqual([]);
    expect(stockPaymentCandidates(items, "Инвестиции", "2027-01")).toEqual([]);
  });
});