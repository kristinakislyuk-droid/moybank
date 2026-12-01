import { parseAmount, type Currency } from "./finance";

export type TransferAccountKind = "goal" | "holding";

export interface TransferAccount {
  key: string;
  kind: TransferAccountKind;
  id: string;
  name: string;
  section: string;
  balance: number;
  currency: Currency;
}

interface GoalLike {
  id: string;
  name: string;
  saved_amount: number;
  currency: Currency;
  kind: string;
}

interface HoldingLike {
  id: string;
  name: string;
  amount: number;
  currency: Currency;
  kind: string;
}

/** Liquid places money can be moved from or to; stock and mining positions are intentionally excluded. */
export function transferAccounts(goals: GoalLike[], holdings: HoldingLike[]): TransferAccount[] {
  const goalAccounts = goals.map((goal) => ({
    key: `goal:${goal.id}`,
    kind: "goal" as const,
    id: goal.id,
    name: goal.name,
    section: goal.kind === "coins" ? "Монетки" : goal.kind === "cushion" ? "Подушка" : "Копилка",
    balance: goal.saved_amount,
    currency: goal.currency,
  }));
  const savingAccounts = holdings
    .filter((holding) => holding.kind === "savings")
    .map((holding) => ({
      key: `holding:${holding.id}`,
      kind: "holding" as const,
      id: holding.id,
      name: holding.name,
      section: "Сбережения",
      balance: holding.amount,
      currency: holding.currency,
    }));
  return [...goalAccounts, ...savingAccounts];
}

/** Internal transfers keep one currency and cannot target the source itself. */
export function transferDestinations(accounts: TransferAccount[], source: TransferAccount): TransferAccount[] {
  return accounts.filter((account) => account.key !== source.key && account.currency === source.currency);
}

export function parseTransferAmount(input: string, currency: Currency, balance: number): number | null {
  const amount = parseAmount(input, currency);
  return amount != null && amount <= balance ? amount : null;
}
