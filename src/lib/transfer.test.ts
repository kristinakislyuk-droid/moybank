import { describe, expect, it } from "vitest";
import { transferAccounts, transferDestinations, transferTargets } from "./transfer";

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
    expect(transferDestinations(accounts, source).map((account) => account.id)).toEqual(["shares", "card"]);
  });
  it("offers child money as a source for own accounts across sections and currencies", () => {
    const accounts = transferAccounts(goals, holdings, [{ amount: 1059, currency: "BYN", usd_amount: null }, { amount: -59, currency: "BYN", usd_amount: null }]);
    const source = accounts.find((account) => account.kind === "kid");
    if (!source) throw new Error("Expected child capital source");
    expect(source.balance).toBe(1000);
    expect(transferDestinations(accounts, source).map((account) => account.id)).toEqual(["coins", "trip", "dollars", "bank", "shares"]);
  });
  it("includes converted child dollars and excludes money already lent", () => {
    const accounts = transferAccounts([], [], [{ amount: 1059, currency: "BYN", usd_amount: 353 }, { amount: -100, currency: "USD", usd_amount: null }]);
    expect(accounts.map((account) => [account.currency, account.balance])).toEqual([["USD", 253]]);
  });
  it("includes investments as requested in both transfer lists", () => {
    const accounts = transferAccounts(goals, holdings);
    expect(accounts.map((account) => account.id)).toEqual(["coins", "trip", "dollars", "bank", "shares"]);
    expect(accounts[0]?.section).toBe("Монетки");
  });

  it("offers dollar goals for coins and excludes the source itself", () => {
    const accounts = transferAccounts(goals, holdings);
    const source = accounts[0];
    if (!source) throw new Error("Expected a coin jar source");
    expect(transferDestinations(accounts, source).map((account) => account.id)).toEqual(["trip", "dollars", "bank", "shares"]);
  });

  it("offers project payouts, mined bitcoin, stock sales and debt returns as sources", () => {
    const sections = { projects: [{ id: "project", name: "Проект" }], mining: [{ id: "mine", name: "Майнинг", mined_btc: 0.004, purchased_btc: 0.001, withdrawn_btc: 0.002, returned_btc: 0 }], stocks: [{ id: "stock", name: "Сбер", ticker: "SBER", quantity: 10 }], debts: [{ id: "debt", person: "Анна", amount: 100, currency: "BYN" as const, interest_pct: 10, direction: "owed_to_me", is_settled: false }] };
    const accounts = transferAccounts([], [], [], sections);
    expect(accounts.map((account) => account.kind)).toEqual(["project", "mining", "stock", "debt"]);
    expect(accounts.find((account) => account.kind === "mining")?.balance).toBe(0.003);
    expect(accounts.find((account) => account.kind === "debt")?.balance).toBe(110);
  });
  it("offers actual projects, bitcoin purchases, wishes, debt repayment and stock purchases as destinations", () => {
    const accounts = transferAccounts(goals, holdings);
    const source = accounts[0];
    if (!source) throw new Error("Expected coins");
    const targets = transferTargets(accounts, source, { projects: [{ id: "p", name: "Проект" }], mining: [{ id: "m", name: "Майнинг", mined_btc: 0, purchased_btc: 0, withdrawn_btc: 0, returned_btc: 0 }], wishes: [{ id: "w", title: "Желание", currency: "BYN", is_done: false }], debts: [{ id: "d", person: "Папа", currency: "BYN", amount: 100, interest_pct: null, direction: "i_owe", is_settled: false }] });
    expect(targets.map((target) => target.kind)).toEqual(["goal", "goal", "holding", "holding", "project", "mining", "wish", "debt", "kid", "expense", "new-debt", "stocks"]);
  });

  it("includes the property insurance and challenge dollar goals when transferring coins", () => {
    const accounts = transferAccounts([...goals,
      { id: "insurance", name: "Страховка имущества", saved_amount: 0, currency: "USD", kind: "goal" },
      { id: "challenge", name: "Для челленджа", saved_amount: 0, currency: "USD", kind: "goal" },
    ], holdings);
    const source = accounts.find((account) => account.id === "coins");
    if (!source) throw new Error("Expected coin source");
    expect(transferDestinations(accounts, source).map((account) => account.id)).toContain("insurance");
    expect(transferDestinations(accounts, source).map((account) => account.id)).toContain("challenge");
  });

});
