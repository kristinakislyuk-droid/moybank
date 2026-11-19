// Pure money logic for «Бюджет»: currencies, conversion and monthly summaries.

export const CURRENCIES = ["BYN", "RUB", "USD", "EUR"] as const;
export type Currency = (typeof CURRENCIES)[number];
export const DEFAULT_CURRENCY: Currency = "BYN";

export const CURRENCY_LABELS: Record<Currency, { symbol: string; name: string }> = {
  BYN: { symbol: "Br", name: "Белорусский рубль" },
  RUB: { symbol: "₽", name: "Российский рубль" },
  USD: { symbol: "$", name: "Доллар США" },
  EUR: { symbol: "€", name: "Евро" },
};

export function isCurrency(value: unknown): value is Currency {
  return typeof value === "string" && (CURRENCIES as readonly string[]).includes(value);
}

/** How many BYN one unit of each currency costs (BYN itself is 1). */
export type Rates = Record<Currency, number>;

export type TxnKind = "income" | "expense";

export interface Txn {
  id: string;
  kind: TxnKind;
  amount: number;
  currency: Currency;
  category: string;
  note: string | null;
  occurred_on: string;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function convert(amount: number, from: Currency, to: Currency, rates: Rates): number {
  if (from === to) return amount;
  return (amount * rates[from]) / rates[to];
}

export interface Summary {
  income: number;
  expense: number;
  balance: number;
}

export function summarize(txns: Txn[], target: Currency, rates: Rates): Summary {
  let income = 0;
  let expense = 0;
  for (const t of txns) {
    const value = convert(Number(t.amount), t.currency, target, rates);
    if (t.kind === "income") income += value;
    else expense += value;
  }
  return { income: round2(income), expense: round2(expense), balance: round2(income - expense) };
}

export interface CategoryTotal {
  category: string;
  total: number;
  share: number;
}

export function byCategory(
  txns: Txn[],
  kind: TxnKind,
  target: Currency,
  rates: Rates,
): CategoryTotal[] {
  const totals = new Map<string, number>();
  for (const t of txns) {
    if (t.kind !== kind) continue;
    const value = convert(Number(t.amount), t.currency, target, rates);
    totals.set(t.category, (totals.get(t.category) ?? 0) + value);
  }
  const sum = [...totals.values()].reduce((a, b) => a + b, 0);
  return [...totals.entries()]
    .map(([category, total]) => ({
      category,
      total: round2(total),
      share: sum > 0 ? total / sum : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

/** "2026-11" → first and last day of that month as ISO dates. */
function parseMonth(month: string): [number, number] {
  const [y = 1970, m = 1] = month.split("-").map(Number);
  return [y, m];
}

export function monthRange(month: string): { from: string; to: string } {
  const [y, m] = parseMonth(month);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const mm = String(m).padStart(2, "0");
  return { from: `${y}-${mm}-01`, to: `${y}-${mm}-${String(last).padStart(2, "0")}` };
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = parseMonth(month);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function currentMonth(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function formatMoney(amount: number, currency: Currency): string {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
