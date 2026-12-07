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

/** Yuan is available in the China ledger without changing household accounts. */
export type ChinaCurrency = Currency | "CNY";
export const CHINA_CURRENCIES = ["CNY", ...CURRENCIES] as const;
export type ChinaRates = Partial<Record<ChinaCurrency, number>>;
export function isChinaCurrency(value: unknown): value is ChinaCurrency {
  return value === "CNY" || isCurrency(value);
}
export function formatChinaMoney(amount: number, currency: ChinaCurrency): string {
  return currency === "CNY" ? `${new Intl.NumberFormat("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount)} ¥` : formatMoney(amount, currency);
}
export function parseChinaNumber(input: string): number | null {
  const text = input.replace(/\s/g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  const value = Number(text);
  return Number.isFinite(value) && value >= 0 ? value : null;
}
export interface ChinaPurchaseMath {
  quantity: number; weight_kg: number; purchase_amount: number; purchase_currency: ChinaCurrency;
  china_rate: number; china_currency: ChinaCurrency; belarus_rate: number; belarus_currency: ChinaCurrency;
  belarus_unit_price: number | null; comparison_currency: ChinaCurrency;
}
export function chinaPurchaseSummary(item: ChinaPurchaseMath, target: Currency, rates: ChinaRates) {
  function money(amount: number, from: ChinaCurrency): number | null {
    if (from === target) return amount;
    const source = rates[from], destination = rates[target];
    return source != null && destination != null && source > 0 && destination > 0 ? amount * source / destination : null;
  }
  const purchase = money(item.purchase_amount, item.purchase_currency);
  const chinaShipping = money(item.weight_kg * item.china_rate, item.china_currency);
  const belarusShipping = money(item.weight_kg * item.belarus_rate, item.belarus_currency);
  const shipping = chinaShipping == null || belarusShipping == null ? null : chinaShipping + belarusShipping;
  const total = purchase == null || shipping == null ? null : purchase + shipping;
  const comparison = item.belarus_unit_price == null ? null : money(item.belarus_unit_price * item.quantity, item.comparison_currency);
  const savings = total == null || comparison == null ? null : comparison - total;
  return { purchase, chinaShipping, belarusShipping, shipping, total, comparison, savings };
}
export function chinaLedgerSummary(items: ChinaPurchaseMath[], target: Currency, rates: ChinaRates) {
  const rows = items.map((item) => chinaPurchaseSummary(item, target, rates));
  const sum = (values: (number | null)[]) => values.some((v) => v == null) ? null : values.reduce<number>((n, v) => n + (v ?? 0), 0);
  const compared = rows.filter((r) => r.savings != null);
  return { total: sum(rows.map((r) => r.total)), shipping: sum(rows.map((r) => r.shipping)), savings: compared.length ? sum(compared.map((r) => r.savings)) : null, compared: compared.length, missing: rows.length - compared.length };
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

/** Transfer amount must fit the available balance and the currency precision. */
export function parseTransferAmount(input: string, currency: Currency, balance: number): number | null {
  const amount = parseAmount(input, currency);
  return amount != null && amount <= balance ? amount : null;
}

/** Credit a transfer at current BYN-per-unit rates, rounded to the destination precision. */
export function transferCredit(amount: number, from: Currency, to: Currency, rates: Rates | null): number | null {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  if (from !== to && (!rates || !Number.isFinite(rates[from]) || !Number.isFinite(rates[to]) || rates[from] <= 0 || rates[to] <= 0)) return null;
  const precision = 10 ** CURRENCY_DECIMALS[to];
  const value = from === to ? amount : rates ? convert(amount, from, to, rates) : 0;
  const rounded = Math.round(value * precision) / precision;
  return Number.isFinite(rounded) && rounded > 0 ? rounded : null;
}

/** Optional project investment percentage, recorded without inferring a yield period. */
export function parseProjectInterest(input: string): number | null {
  const cleaned = input.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) && value >= 0 ? value : null;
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

export type YieldPeriod = "once" | "month" | "year";
export interface InvestmentYield {
  invested: number | null;
  interest_pct: number | null;
  payout_amount: number | null;
  yield_period: YieldPeriod;
  yield_periods: number;
  received_income: number;
  currency: Currency;
}

/** Simple interest or a fixed rent payment; unpaid income is not held capital. */
export function investmentIncome(value: InvestmentYield): { accrued: number; received: number; owed: number } | null {
  if (value.interest_pct == null && value.payout_amount == null) return null;
  const perPeriod = value.payout_amount ?? ((value.invested ?? 0) * (value.interest_pct ?? 0) / 100);
  const count = value.yield_period === "once" ? 1 : value.yield_periods;
  const precision = 10 ** CURRENCY_DECIMALS[value.currency];
  const accrued = Math.round(perPeriod * count * precision) / precision;
  return { accrued, received: value.received_income, owed: Math.round(Math.max(0, accrued - value.received_income) * precision) / precision };
}

export function investmentPrincipalAndIncome(value: InvestmentYield): number | null {
  const income = investmentIncome(value);
  if (!income || value.interest_pct == null || value.invested == null) return null;
  const precision = 10 ** CURRENCY_DECIMALS[value.currency];
  return Math.round((value.invested + income.owed) * precision) / precision;
}

/** Market value of a stock position in rubles; null while the price is unknown. */
export function positionValue(quantity: number, price: number | null): number | null {
  if (price == null) return null;
  return Math.round(quantity * price * 100) / 100;
}

/** Historical share quantity and per-share payouts retain fractional precision. */
export function parseDividendNumber(input: string): number | null {
  const cleaned = input.replace(/[\s\u00a0]/g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** Suggested ruble payout; the actual received amount is recorded independently. */
export function dividendExpectedPayment(quantity: number, perShare: number): number | null {
  if (!Number.isFinite(quantity) || !Number.isFinite(perShare) || quantity <= 0 || perShare <= 0) return null;
  const amount = round2(quantity * perShare);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

export function dividendReceivedTotal(entries: { amount: number }[]): number {
  return round2(entries.reduce((sum, entry) => sum + entry.amount, 0));
}

export function stockPurchaseDebit(quantity: number, rubPrice: number, currency: Currency, rates: Rates | null): number | null {
  if (!Number.isFinite(quantity) || !Number.isFinite(rubPrice) || quantity <= 0 || rubPrice <= 0) return null;
  const cost = positionValue(quantity, rubPrice);
  if (cost == null || (currency !== "RUB" && !rates)) return null;
  const precision = 10 ** CURRENCY_DECIMALS[currency];
  return Math.round((currency === "RUB" ? cost : rates ? convert(cost, "RUB", currency, rates) : 0) * precision) / precision;
}

export function stockSaleQuantity(rubles: number, price: number | null): number | null {
  if (price == null || !Number.isFinite(price) || price <= 0 || !Number.isFinite(rubles) || rubles <= 0) return null;
  const quantity = round8(rubles / price);
  return quantity > 0 ? quantity : null;
}

/** What a borrower must return: the loan plus a one-time interest percent. */
export function debtTotal(amount: number, interestPct: number | null): number {
  if (interestPct == null || interestPct <= 0) return amount;
  return Math.round(amount * (1 + interestPct / 100) * 1e8) / 1e8;
}

/** Unknown historical dates are allowed; a repayment cannot precede the loan. */
export function validDebtDates(issuedOn: string, returnedOn: string): boolean {
  return !issuedOn || !returnedOn || returnedOn >= issuedOn;
}

/** Lifetime mining production is retained; only the unwithdrawn balance is held. */
export function miningBalance(minedBtc: number, withdrawnBtc: number, returnedBtc = 0, purchasedBtc = 0): number {
  return round8(Math.max(0, minedBtc + purchasedBtc - withdrawnBtc + returnedBtc));
}

export function miningInvested(equipmentUsd: number, purchasedUsd: number): number {
  return round2(equipmentUsd + purchasedUsd);
}

/** Quantity-weighted acquisition price; withdrawals do not invent a new historical price. */
export function bitcoinAveragePrice(btc: number, usd: number): number | null {
  if (!Number.isFinite(btc) || !Number.isFinite(usd) || btc <= 0 || usd < 0) return null;
  const price = round2(usd / btc);
  return Number.isFinite(price) ? price : null;
}

export function bitcoinLotValue(btc: number, price: number): number | null {
  if (!Number.isFinite(btc) || !Number.isFinite(price) || btc <= 0 || price <= 0) return null;
  const value = round2(btc * price);
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function miningAcquisitionPrices(value: { mined_btc: number; priced_mined_btc: number; mined_value_usd: number; purchased_btc: number; purchased_usd: number }) {
  return {
    mined: bitcoinAveragePrice(value.priced_mined_btc, value.mined_value_usd),
    purchased: bitcoinAveragePrice(value.purchased_btc, value.purchased_usd),
    combined: bitcoinAveragePrice(value.priced_mined_btc + value.purchased_btc, value.mined_value_usd + value.purchased_usd),
    unpriced: round8(Math.max(0, value.mined_btc - value.priced_mined_btc)),
  };
}

export function validMiningHistoryChange(state: { mined_btc: number; purchased_btc: number; withdrawn_btc: number; returned_btc: number }, oldEntry: { kind: "add" | "buy" | "withdraw" | "return"; btc: number } | null, newEntry: { kind: "add" | "buy" | "withdraw" | "return"; btc: number } | null): boolean {
  const totals = { add: state.mined_btc, buy: state.purchased_btc, withdraw: state.withdrawn_btc, return: state.returned_btc };
  if (oldEntry) totals[oldEntry.kind] = round8(totals[oldEntry.kind] - oldEntry.btc);
  if (newEntry) totals[newEntry.kind] = round8(totals[newEntry.kind] + newEntry.btc);
  return Object.values(totals).every((value) => Number.isFinite(value) && value >= 0) && totals.return <= totals.withdraw && round8(totals.add + totals.buy - totals.withdraw + totals.return) >= 0;
}

export function projectRepayment(entries: { amount: number; currency: Currency; kind: "investment" | "income"; interest_pct?: number | null }[], currency: Currency, rates: Rates) {
  const promised = totalIn(entries.filter((entry) => entry.kind === "investment").map((entry) => ({ amount: debtTotal(entry.amount, entry.interest_pct ?? null), currency: entry.currency })), currency, rates);
  const received = totalIn(entries.filter((entry) => entry.kind === "income"), currency, rates);
  const precision = 10 ** CURRENCY_DECIMALS[currency];
  return { total: promised, remaining: Math.round(Math.max(0, promised - received) * precision) / precision };
}

export function miningReturnAvailable(withdrawnBtc: number, returnedBtc: number): number {
  return round8(Math.max(0, withdrawnBtc - returnedBtc));
}

/** Bitcoin mining: what was put in (USD), what the mined coins are worth now and the profit. */
export function miningStats(investedUsd: number, minedBtc: number, rates: Rates) {
  const valueUsd = Math.round(convert(minedBtc, "BTC", "USD", rates) * 100) / 100;
  const profitUsd = Math.round((valueUsd - investedUsd) * 100) / 100;
  return { valueUsd, profitUsd, pct: investedUsd > 0 ? profitUsd / investedUsd : null };
}

export interface KidEntry {
  amount: number;
  currency: Currency;
  usd_amount: number | null;
}

/** Child's capital: money still in its original currency plus what was exchanged into dollars. */
export function kidCapital(entries: KidEntry[]): { notConverted: { amount: number; currency: Currency }[]; usd: number } {
  const by = new Map<Currency, number>();
  let usd = 0;
  for (const e of entries) {
    if (e.usd_amount != null) usd += e.usd_amount;
    else by.set(e.currency, (by.get(e.currency) ?? 0) + e.amount);
  }
  return {
    notConverted: [...by.entries()].map(([currency, amount]) => {
      const precision = 10 ** CURRENCY_DECIMALS[currency];
      return { currency, amount: Math.round(amount * precision) / precision };
    }),
    usd: Math.round(usd * 100) / 100,
  };
}

/** Spendable child capital in a currency, including previously exchanged dollars. */
export function kidAvailable(entries: KidEntry[], currency: Currency): number {
  const cap = kidCapital(entries);
  const amount = (cap.notConverted.find((entry) => entry.currency === currency)?.amount ?? 0) + (currency === "USD" ? cap.usd : 0);
  const precision = 10 ** CURRENCY_DECIMALS[currency];
  return Math.round(amount * precision) / precision;
}

/** Only child purchases are expenses; loans and own-account transfers remain separate. */
export function kidExpenseHistory<T extends { amount: number; currency: Currency; occurred_on: string; loan_id: string | null; transfer_holding_id: string | null; external_transfer?: boolean }>(entries: T[]) {
  const months = new Map<string, T[]>();
  for (const entry of entries) {
    if (entry.amount >= 0 || entry.loan_id != null || entry.transfer_holding_id != null || entry.external_transfer) continue;
    const month = entry.occurred_on.slice(0, 7);
    const list = months.get(month) ?? [];
    list.push(entry);
    months.set(month, list);
  }
  return [...months.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([month, purchases]) => ({
    month,
    entries: [...purchases].sort((a, b) => b.occurred_on.localeCompare(a.occurred_on)),
    totals: CURRENCIES.flatMap((currency) => {
      const matching = purchases.filter((entry) => entry.currency === currency);
      if (!matching.length) return [];
      const precision = 10 ** CURRENCY_DECIMALS[currency];
      return [{ currency, amount: Math.round(matching.reduce((sum, entry) => sum - entry.amount, 0) * precision) / precision }];
    }),
  }));
}

/** Group every child ledger operation by its recorded date, newest month and day first. */
export function kidOperationMonths<T extends { occurred_on: string }>(entries: T[]) {
  const months = new Map<string, T[]>();
  for (const entry of entries) {
    const month = entry.occurred_on.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), entry]);
  }
  return [...months.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([month, operations]) => ({ month, entries: operations.sort((a, b) => b.occurred_on.localeCompare(a.occurred_on)) }));
}

/** Outstanding child loans are assets, not spendable money. */
export function kidLoanTotal(loans: { amount: number; currency: Currency; returned_on: string | null }[], currency: Currency, rates: Rates): number {
  return totalIn(loans.filter((loan) => loan.returned_on == null), currency, rates);
}

export function kidTotalCapital(entries: KidEntry[], loans: { amount: number; currency: Currency; returned_on: string | null }[], currency: Currency, rates: Rates): number {
  const cap = kidCapital(entries);
  return totalIn([...cap.notConverted, { amount: cap.usd, currency: "USD" }, { amount: kidLoanTotal(loans, currency, rates), currency }], currency, rates);
}

export function kidDisplayBuckets(entries: KidEntry[]) {
  const cap = kidCapital(entries);
  return { notConverted: cap.notConverted.filter((item) => item.currency !== "USD"), usd: kidAvailable(entries, "USD") };
}

/** Project cash result: all money received minus all money invested. */
export function projectSummary(entries: { amount: number; currency: Currency; kind: "investment" | "income" }[], currency: Currency, rates: Rates) {
  const invested = totalIn(entries.filter((entry) => entry.kind === "investment"), currency, rates);
  const received = totalIn(entries.filter((entry) => entry.kind === "income"), currency, rates);
  const precision = 10 ** CURRENCY_DECIMALS[currency];
  return { invested, received, profit: Math.round((received - invested) * precision) / precision };
}

export function monthlyAnalytics(txns: Txn[], endMonth: string, currency: Currency, rates: Rates) {
  return Array.from({ length: 6 }, (_, index) => {
    const month = shiftMonth(endMonth, index - 5);
    return { month, ...summarize(txns.filter((txn) => txn.occurred_on.startsWith(month)), currency, rates) };
  });
}

export interface AnalyticsDebt {
  amount: number;
  currency: Currency;
  interest_pct: number | null;
  direction: "i_owe" | "owed_to_me";
  issued_on: string | null;
  returned_on: string | null;
  is_settled: boolean;
}

/** Historical debt balances use explicit issue/return dates, not invented dates. */
export function debtAnalytics(debts: AnalyticsDebt[], endMonth: string, currency: Currency, rates: Rates) {
  const totals = (items: AnalyticsDebt[]) => ({
    owed: totalIn(items.filter((d) => d.direction === "i_owe").map((d) => ({ amount: debtTotal(d.amount, d.interest_pct), currency: d.currency })), currency, rates),
    receivable: totalIn(items.filter((d) => d.direction === "owed_to_me").map((d) => ({ amount: debtTotal(d.amount, d.interest_pct), currency: d.currency })), currency, rates),
  });
  const dated = debts.filter((d) => d.issued_on != null && (!d.is_settled || d.returned_on != null));
  return {
    current: totals(debts.filter((d) => !d.is_settled)),
    undated: debts.length - dated.length,
    series: Array.from({ length: 6 }, (_, index) => {
      const month = shiftMonth(endMonth, index - 5);
      const end = monthRange(month).to;
      return { month, ...totals(dated.filter((d) => d.issued_on != null && d.issued_on <= end && (d.returned_on == null || d.returned_on > end))) };
    }),
  };
}

/** Project trends preserve their own ledger, including the opening balance before the window. */
export function projectAnalytics(entries: { amount: number; currency: Currency; kind: "investment" | "income"; occurred_on: string }[], endMonth: string, currency: Currency, rates: Rates) {
  return Array.from({ length: 6 }, (_, index) => {
    const month = shiftMonth(endMonth, index - 5);
    const end = monthRange(month).to;
    const monthly = projectSummary(entries.filter((e) => e.occurred_on.startsWith(month)), currency, rates);
    const cumulative = projectSummary(entries.filter((e) => e.occurred_on <= end), currency, rates);
    return { month, ...monthly, cumulativeProfit: cumulative.profit };
  });
}

/** Current investment snapshots do not imply a historical valuation series. */
export function investmentAnalytics(
  holdings: ({ kind: string; amount: number } & InvestmentYield)[],
  stocks: { ticker: string; quantity: number; avg_price: number | null }[],
  mining: { invested_usd: number; purchased_usd: number; mined_btc: number; withdrawn_btc: number; returned_btc: number; purchased_btc: number }[],
  prices: Record<string, number | null>, currency: Currency, rates: Rates,
) {
  const investments = holdings.filter((h) => h.kind === "investment");
  return [
    { name: "Вклады и бизнес", invested: investments.every((h) => h.invested != null) ? totalIn(investments.map((h) => ({ amount: h.invested ?? 0, currency: h.currency })), currency, rates) : null,
      value: totalIn(investments, currency, rates), owed: totalIn(investments.map((h) => ({ amount: investmentIncome(h)?.owed ?? 0, currency: h.currency })), currency, rates) },
    { name: "Акции", invested: stocks.every((s) => s.avg_price != null) ? totalIn(stocks.map((s) => ({ amount: s.quantity * (s.avg_price ?? 0), currency: "RUB" })), currency, rates) : null,
      value: stocks.every((s) => prices[s.ticker] != null) ? totalIn(stocks.map((s) => ({ amount: positionValue(s.quantity, prices[s.ticker] ?? null) ?? 0, currency: "RUB" })), currency, rates) : null, owed: 0 },
    { name: "Биткоин / майнинг", invested: totalIn(mining.map((m) => ({ amount: miningInvested(m.invested_usd, m.purchased_usd), currency: "USD" })), currency, rates),
      value: totalIn(mining.map((m) => ({ amount: miningBalance(m.mined_btc, m.withdrawn_btc, m.returned_btc, m.purchased_btc), currency: "BTC" })), currency, rates), owed: 0 },
  ];
}

export interface PlannedItem {
  amount: number;
  currency: Currency;
  is_paid: boolean;
}

/** Month budget plan: total of mandatory payments, how much is already paid and what is left. */
export function planSummary(items: PlannedItem[], target: Currency, rates: Rates) {
  const planned = totalIn(items, target, rates);
  const paid = totalIn(items.filter((i) => i.is_paid), target, rates);
  const f = 10 ** CURRENCY_DECIMALS[target];
  return { planned, paid, left: Math.round((planned - paid) * f) / f };
}

/** Coin jar: adds a coin and keeps two decimals. */
export function addCoin(saved: number, coin: number): number {
  return Math.round((saved + coin) * 100) / 100;
}
