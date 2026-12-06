import { describe, expect, it } from "vitest";
import { transferAccounts, transferDestinations } from "./transfer";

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
  it("allows moving money from one own savings account to another", () => {
    const accounts = transferAccounts([], [...holdings, { id: "card", name: "Карта", amount: 100, currency: "BYN", kind: "savings" }]);
    const source = accounts.find((account) => account.id === "bank");
    if (!source) throw new Error("Expected savings source");
    expect(transferDestinations(accounts, source).map((account) => account.id)).toEqual(["card"]);
  });
  it("offers child money as a source for the owner's savings in the same currency", () => {
    const accounts = transferAccounts(goals, holdings, [{ amount: 1059, currency: "BYN", usd_amount: null }, { amount: -59, currency: "BYN", usd_amount: null }]);
    const source = accounts.find((account) => account.kind === "kid");
    if (!source) throw new Error("Expected child capital source");
    expect(source.balance).toBe(1000);
    expect(transferDestinations(accounts, source).map((account) => account.id)).toEqual(["bank"]);
  });
  it("includes converted child dollars and excludes money already lent", () => {
    const accounts = transferAccounts([], [], [{ amount: 1059, currency: "BYN", usd_amount: 353 }, { amount: -100, currency: "USD", usd_amount: null }]);
    expect(accounts.map((account) => [account.currency, account.balance])).toEqual([["USD", 253]]);
  });
  it("offers coin jars, goals, cushions and savings, but not investment positions", () => {
    const accounts = transferAccounts(goals, holdings);
    expect(accounts.map((account) => account.id)).toEqual(["coins", "trip", "dollars", "bank"]);
    expect(accounts[0]?.section).toBe("Монетки");
  });

  it("does not allow transferring to the same place or another currency", () => {
    const accounts = transferAccounts(goals, holdings);
    const source = accounts[0];
    if (!source) throw new Error("Expected a coin jar source");
    expect(transferDestinations(accounts, source).map((account) => account.id)).toEqual(["trip", "bank"]);
  });

});
