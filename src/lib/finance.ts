// Pure money logic for «Банк»: currencies, conversion and monthly summaries.

export const CURRENCIES = ["BYN", "RUB", "USD", "EUR", "BTC"] as const;
export type Currency = (typeof CURRENCIES)[number];
export const DEFAULT_CURRENCY: Currency = "BYN";

export const CURRENCY_LABELS: Record<Currency, { symbol: string; name: string }> = {
  BYN: { symbol: "Br", name: "Белорусский рубль" },
  RUB: { symbol: "₽", name: "Российский рубль" },
  USD: { symbol: "$", name: "Доллар США" },
  EUR: { symbol: "€", name: "Евро" },
  BTC: { symbol: "₿", name: "Биткоин" },
};

/** Decimal places kept for each currency (bitcoin goes down to satoshi). */
export const CURRENCY_DECIMALS: Record<Currency, number> = { BYN: 2, RUB: 2, USD: 2, EUR: 2, BTC: 8 };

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
const round8 = (n: number) => Math.round(n * 1e8) / 1e8;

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
  const r = target === "BTC" ? round8 : round2;
  return { income: r(income), expense: r(expense), balance: r(income - expense) };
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
      total: target === "BTC" ? round8(total) : round2(total),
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
  const decimals = CURRENCY_DECIMALS[currency];
  const num = new Intl.NumberFormat("ru-RU", {
    minimumFractionDigits: currency === "BTC" ? 0 : 2,
    maximumFractionDigits: currency === "BTC" && Math.abs(amount) >= 1 ? 4 : decimals,
  }).format(amount);
  return `${num.replace("-", "\u2212")}\u00a0${CURRENCY_LABELS[currency].symbol}`;
}

/** Parses user input like "1 234,5" into a number rounded to the currency's precision; null if invalid or not positive. */
export function parseAmount(input: string, currency: Currency): number | null {
  const cleaned = input.replace(/[\s\u00a0]/g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value <= 0) return null;
  const f = 10 ** CURRENCY_DECIMALS[currency];
  const rounded = Math.round(value * f) / f;
  return rounded > 0 ? rounded : null;
}

/** Sum of amounts in mixed currencies, converted into one. */
export function totalIn(
  items: { amount: number; currency: Currency }[],
  target: Currency,
  rates: Rates,
): number {
  const sum = items.reduce((acc, i) => acc + convert(i.amount, i.currency, target, rates), 0);
  const f = 10 ** CURRENCY_DECIMALS[target];
  return Math.round(sum * f) / f;
}

/** Share of a piggy bank's goal already saved, from 0 to 1. */
export function goalProgress(saved: number, target: number): number {
  if (target <= 0) return 0;
  return Math.min(1, Math.max(0, saved / target));
}

/** Profit of an investment: absolute and relative to what was put in. */
export function investmentReturn(current: number, invested: number | null): { profit: number; pct: number } | null {
  if (invested == null || invested <= 0) return null;
  return { profit: current - invested, pct: (current - invested) / invested };
}

/** Market value of a stock position in rubles; null while the price is unknown. */
export function positionValue(quantity: number, price: number | null): number | null {
  if (price == null) return null;
  return Math.round(quantity * price * 100) / 100;
}
