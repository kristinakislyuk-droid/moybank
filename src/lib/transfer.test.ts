import { describe, expect, it } from "vitest";
import { parseTransferAmount, transferAccounts, transferDestinations } from "./transfer";

const goals = [
  { id: "coins", name: "Банка", saved_amount: 12, currency: "BYN" as const, kind: "coins" },
  { id: "trip", name: "Отпуск", saved_amount: 100, currency: "BYN" as const, kind: "goal" },
  { id: "dollars", name: "Доллары", saved_amount: 20, currency: "USD" as const, kind: "goal" },
];
const holdings = [
  { id: "bank", name: "Депозит", amount: 500, currency: "BYN" as const, kind: "savings" },
  { id: "shares", name: "Брокер", amount: 900, currency: "BYN" as const, kind: "investment" },
];

describe("money transfers", () => {
  it("offers coin jars, goals, cushions and savings, but not investment positions", () => {
    const accounts = transferAccounts(goals, holdings);
    expect(accounts.map((account) => account.id)).toEqual(["coins", "trip", "dollars", "bank"]);
    expect(accounts[0]?.section).toBe("Монетки");
  });

  it("does not allow transferring to the same place or another currency", () => {
    const accounts = transferAccounts(goals, holdings);
    const source = accounts[0]!;
    expect(transferDestinations(accounts, source).map((account) => account.id)).toEqual(["trip", "bank"]);
  });

  it("rejects a transfer larger than the source balance", () => {
    expect(parseTransferAmount("12,01", "BYN", 12)).toBeNull();
    expect(parseTransferAmount("12", "BYN", 12)).toBe(12);
  });
});
