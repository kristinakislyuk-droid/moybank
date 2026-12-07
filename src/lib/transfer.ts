import { CURRENCIES, kidAvailable, miningBalance, debtTotal, transferCredit, type KidEntry, type Currency } from "./finance";

export type TransferAccountKind = "goal" | "holding" | "kid" | "project" | "mining" | "stock" | "debt";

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

interface ProjectLike { id: string; name: string }
interface MiningLike { id: string; name: string; mined_btc: number; purchased_btc: number; withdrawn_btc: number; returned_btc: number }
interface StockLike { id: string; name: string | null; ticker: string; quantity: number }
interface DebtLike { id: string; person: string; amount: number; currency: Currency; interest_pct: number | null; direction: string; is_settled: boolean }
interface WishLike { id: string; title: string; currency: Currency; is_done: boolean }
export interface TransferSections { projects?: ProjectLike[]; mining?: MiningLike[]; stocks?: StockLike[]; debts?: DebtLike[]; wishes?: WishLike[] }
export interface TransferTarget { key: string; kind: TransferAccountKind | "expense" | "wish" | "new-debt" | "stocks"; id?: string; name: string; section: string; currency: Currency }

/** Sources distinguish ordinary balances from project payouts, BTC withdrawals and stock sales. */
export function transferAccounts(goals: GoalLike[], holdings: HoldingLike[], kid: KidEntry[] = [], sections: TransferSections = {}): TransferAccount[] {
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
    .map((holding) => ({
      key: `holding:${holding.id}`,
      kind: "holding" as const,
      id: holding.id,
      name: holding.name,
      section: holding.kind === "investment" ? "Инвестиции" : "Сбережения",
      balance: holding.amount,
      currency: holding.currency,
    }));
  const kidAccounts = CURRENCIES.map((currency) => ({ key: `kid:${currency}`, kind: "kid" as const, id: currency, name: "Капитал Мишки", section: "Мишка", balance: kidAvailable(kid, currency), currency })).filter((account) => account.balance > 0);
  const projectAccounts: TransferAccount[] = (sections.projects ?? []).map((item) => ({ key: `project:${item.id}`, kind: "project", id: item.id, name: item.name, section: "Выплата из проекта", balance: Infinity, currency: "BYN" }));
  const miningAccounts: TransferAccount[] = (sections.mining ?? []).map((item) => ({ key: `mining:${item.id}`, kind: "mining", id: item.id, name: item.name, section: "Биткоин", balance: miningBalance(item.mined_btc, item.withdrawn_btc, item.returned_btc, item.purchased_btc), currency: "BTC" }));
  const stockAccounts: TransferAccount[] = (sections.stocks ?? []).filter((item) => item.quantity > 0).map((item) => ({ key: `stock:${item.id}`, kind: "stock", id: item.id, name: item.name ?? item.ticker, section: "Продажа акций", balance: item.quantity, currency: "RUB" }));
  const debtAccounts: TransferAccount[] = (sections.debts ?? []).filter((item) => item.direction === "owed_to_me" && !item.is_settled).map((item) => ({ key: `debt:${item.id}`, kind: "debt", id: item.id, name: item.person, section: "Возврат выданного долга", balance: transferCredit(debtTotal(item.amount, item.interest_pct), item.currency, item.currency, null) ?? 0, currency: item.currency }));
  return [...goalAccounts, ...savingAccounts, ...kidAccounts, ...projectAccounts, ...miningAccounts, ...stockAccounts, ...debtAccounts];
}

/** Cash destinations exclude the source; other financial actions are built separately below. */
export function transferDestinations(accounts: TransferAccount[], source: TransferAccount): TransferAccount[] {
  return accounts.filter((account) => (account.kind === "goal" || account.kind === "holding") && account.key !== source.key);
}

export function transferTargets(accounts: TransferAccount[], source: TransferAccount, sections: TransferSections = {}): TransferTarget[] {
  return [
    ...transferDestinations(accounts, source),
    ...(sections.projects ?? []).filter((item) => source.key !== `project:${item.id}`).map((item): TransferTarget => ({ key: `project:${item.id}`, kind: "project", id: item.id, name: item.name, section: "Вложение в проект", currency: source.currency })),
    ...(sections.mining ?? []).filter((item) => source.key !== `mining:${item.id}`).map((item): TransferTarget => ({ key: `mining:${item.id}`, kind: "mining", id: item.id, name: item.name, section: "Покупка BTC", currency: "USD" })),
    ...(sections.wishes ?? []).filter((item) => !item.is_done).map((item): TransferTarget => ({ key: `wish:${item.id}`, kind: "wish", id: item.id, name: item.title, section: "Оплата желания", currency: item.currency })),
    ...(sections.debts ?? []).filter((item) => item.direction === "i_owe" && !item.is_settled).map((item): TransferTarget => ({ key: `debt:${item.id}`, kind: "debt", id: item.id, name: item.person, section: "Полный возврат долга", currency: item.currency })),
    ...(source.kind !== "kid" ? [{ key: "kid", kind: "kid" as const, name: "Капитал Мишки", section: "Мишка", currency: source.currency }] : []),
    { key: "expense", kind: "expense", name: "Расход", section: "Оплата", currency: source.currency },
    { key: "new-debt", kind: "new-debt", name: "Дать в долг", section: "Долги", currency: source.currency },
    { key: "stocks", kind: "stocks", name: "Купить акции", section: "Акции", currency: "RUB" },
  ];
}

