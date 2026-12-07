import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert } from "@/integrations/supabase/types";
import { isCurrency, type Currency, type TxnKind, type YieldPeriod, type Rates } from "./finance";
import { MOEX_REFRESH_MS } from "./moex";
import { getMoexQuotes } from "./moex.functions";
import { plannedCopies } from "./planned";

const cur = (c: string): Currency => (isCurrency(c) ? c : "BYN");

export const WISH_BUCKET = "wish-photos";

export interface Goal {
  id: string;
  name: string;
  target_amount: number;
  saved_amount: number;
  currency: Currency;
  deadline: string | null;
  kind: GoalKind;
}

/** goal — копилка на мечту, cushion — подушка безопасности, coins — копилка монетками. */
export type GoalKind = "goal" | "cushion" | "coins";

export interface Holding {
  id: string;
  kind: "savings" | "investment";
  name: string;
  amount: number;
  invested: number | null;
  currency: Currency;
  note: string | null;
  interest_pct: number | null;
  payout_amount: number | null;
  yield_period: YieldPeriod;
  yield_periods: number;
  received_income: number;
}

export interface Wish {
  id: string;
  title: string;
  price: number | null;
  currency: Currency;
  priority: 1 | 2 | 3;
  link: string | null;
  note: string | null;
  is_done: boolean;
  image_path: string | null;
  image_url: string | null;
}

export type DebtDirection = "i_owe" | "owed_to_me";

export interface Debt {
  id: string;
  direction: DebtDirection;
  person: string;
  amount: number;
  currency: Currency;
  due_date: string | null;
  note: string | null;
  is_settled: boolean;
  interest_pct: number | null;
  issued_on: string | null;
  returned_on: string | null;
}

export const goalsQuery = queryOptions({
  queryKey: ["goals"],
  queryFn: async (): Promise<Goal[]> => {
    const { data, error } = await supabase
      .from("savings_goals")
      .select("id, name, target_amount, saved_amount, currency, deadline, kind")
      .order("created_at");
    if (error) throw error;
    return (data ?? []).map((r) => ({
      ...r,
      target_amount: Number(r.target_amount),
      saved_amount: Number(r.saved_amount),
      currency: cur(r.currency),
      kind: (r.kind === "cushion" || r.kind === "coins" ? r.kind : "goal") as GoalKind,
    }));
  },
});

export const holdingsQuery = queryOptions({
  queryKey: ["holdings"],
  queryFn: async (): Promise<Holding[]> => {
    const { data, error } = await supabase
      .from("holdings")
      .select("id, kind, name, amount, invested, currency, note, interest_pct, payout_amount, yield_period, yield_periods, received_income")
      .order("created_at");
    if (error) throw error;
    return (data ?? []).map((r) => ({
      ...r,
      kind: r.kind === "investment" ? "investment" : "savings",
      amount: Number(r.amount),
      invested: r.invested == null ? null : Number(r.invested),
      interest_pct: r.interest_pct == null ? null : Number(r.interest_pct),
      payout_amount: r.payout_amount == null ? null : Number(r.payout_amount),
      yield_period: r.yield_period === "month" || r.yield_period === "year" ? r.yield_period : "once",
      yield_periods: Number(r.yield_periods),
      received_income: Number(r.received_income),
      currency: cur(r.currency),
    }));
  },
});

export const wishesQuery = queryOptions({
  queryKey: ["wishes"],
  queryFn: async (): Promise<Wish[]> => {
    const { data, error } = await supabase
      .from("wishes")
      .select("id, title, price, currency, priority, link, note, is_done, image_path")
      .order("priority")
      .order("created_at", { ascending: false });
    if (error) throw error;
    const paths = (data ?? []).map((r) => r.image_path).filter((p): p is string => !!p);
    const urls = new Map<string, string>();
    if (paths.length) {
      const { data: signed } = await supabase.storage.from(WISH_BUCKET).createSignedUrls(paths, 60 * 60 * 6);
      for (const s of signed ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
    }
    return (data ?? []).map((r) => ({
      ...r,
      image_url: r.image_path ? (urls.get(r.image_path) ?? null) : null,
      price: r.price == null ? null : Number(r.price),
      currency: cur(r.currency),
      priority: (r.priority === 1 || r.priority === 3 ? r.priority : 2) as 1 | 2 | 3,
    }));
  },
});

export const debtsQuery = queryOptions({
  queryKey: ["debts"],
  queryFn: async (): Promise<Debt[]> => {
    const { data, error } = await supabase
      .from("debts")
      .select("id, direction, person, amount, currency, due_date, note, is_settled, interest_pct, issued_on, returned_on")
      .order("is_settled")
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((r) => ({
      ...r,
      direction: r.direction === "i_owe" ? "i_owe" : "owed_to_me",
      amount: Number(r.amount),
      interest_pct: r.interest_pct == null ? null : Number(r.interest_pct),
      currency: cur(r.currency),
    }));
  },
});

async function check(p: PromiseLike<{ error: unknown }>) {
  const { error } = await p;
  if (error) throw error;
}

export const saveGoal = (v: TablesInsert<"savings_goals">, id?: string) =>
  check(id ? supabase.from("savings_goals").update(v).eq("id", id) : supabase.from("savings_goals").insert(v));
export const saveHolding = (v: TablesInsert<"holdings">, id?: string) =>
  check(id ? supabase.from("holdings").update(v).eq("id", id) : supabase.from("holdings").insert(v));
export const saveWish = (v: TablesInsert<"wishes">, id?: string) =>
  check(id ? supabase.from("wishes").update(v).eq("id", id) : supabase.from("wishes").insert(v));
export const saveDebt = (v: TablesInsert<"debts">, id?: string) =>
  check(id ? supabase.from("debts").update(v).eq("id", id) : supabase.from("debts").insert(v));

export const setGoalSaved = (id: string, saved: number) =>
  check(supabase.from("savings_goals").update({ saved_amount: saved }).eq("id", id));
export const setWishDone = (id: string, done: boolean) =>
  check(supabase.from("wishes").update({ is_done: done }).eq("id", id));
export const setDebtSettled = (id: string, returnedOn: string | null) =>
  check(supabase.from("debts").update({ is_settled: returnedOn != null, returned_on: returnedOn }).eq("id", id));

export type RowTable =
  | "savings_goals"
  | "holdings"
  | "wishes"
  | "debts"
  | "stocks"
  | "mining"
  | "categories"
  | "planned_payments"
  | "recurring_items"
  | "kid_capital";

export const removeRow = (table: RowTable, id: string) =>
  check(supabase.from(table).delete().eq("id", id));

export interface Stock {
  id: string;
  ticker: string;
  name: string | null;
  quantity: number;
  avg_price: number | null;
}

export const stocksQuery = queryOptions({
  queryKey: ["stocks"],
  queryFn: async (): Promise<Stock[]> => {
    const { data, error } = await supabase
      .from("stocks")
      .select("id, ticker, name, quantity, avg_price")
      .gt("quantity", 0)
      .order("created_at");
    if (error) throw error;
    return (data ?? []).map((r) => ({
      ...r,
      quantity: Number(r.quantity),
      avg_price: r.avg_price == null ? null : Number(r.avg_price),
    }));
  },
});

export function quotesQuery(tickers: string[]) {
  const list = [...new Set(tickers)].sort();
  return queryOptions({
    queryKey: ["quotes", list.join(",")],
    queryFn: async () => {
      const result = await getMoexQuotes({ data: { tickers: list } });
      if (result.error) throw new Error(result.error);
      return result;
    },
    staleTime: 10 * 1000,
    refetchInterval: MOEX_REFRESH_MS,
    retry: 1,
  });
}

export const saveStock = (v: TablesInsert<"stocks">, id?: string) =>
  check(id ? supabase.from("stocks").update(v).eq("id", id) : supabase.from("stocks").insert(v));

/* ---------- Money transfers ---------- */

export interface TransferInput {
  sourceKind: "goal" | "holding" | "kid";
  sourceId: string;
  sourceCurrency?: Currency;
  destinationKind: "goal" | "holding" | "kid" | "expense";
  destinationId?: string;
  amount: number;
  category: string;
  note: string;
  occurredOn: string;
  conversion?: { destinationCurrency: Currency; rates: Rates };
}

/** Atomically moves money between liquid sections or records the linked expense / child-capital entry. */
export function transferMoney(value: TransferInput) {
  if (value.sourceKind === "kid") {
    if (value.destinationKind !== "holding" || !value.destinationId || !value.sourceCurrency) throw new Error("DESTINATION_NOT_FOUND");
    return check(supabase.rpc("transfer_kid_to_holding", { p_holding_id: value.destinationId, p_amount: value.amount, p_currency: value.sourceCurrency, p_date: value.occurredOn, p_note: value.note }));
  }
  if (value.conversion) {
    if (!value.destinationId || !value.sourceCurrency || (value.destinationKind !== "goal" && value.destinationKind !== "holding")) throw new Error("DESTINATION_NOT_FOUND");
    return check(supabase.rpc("transfer_converted_money", {
      p_source_kind: value.sourceKind,
      p_source_id: value.sourceId,
      p_destination_kind: value.destinationKind,
      p_destination_id: value.destinationId,
      p_amount: value.amount,
      p_source_rate: value.conversion.rates[value.sourceCurrency],
      p_destination_rate: value.conversion.rates[value.conversion.destinationCurrency],
    }));
  }
  return check(
    supabase.rpc("transfer_money", {
      p_source_kind: value.sourceKind,
      p_source_id: value.sourceId,
      p_destination_kind: value.destinationKind,
      p_destination_id: value.destinationId ?? "00000000-0000-0000-0000-000000000000",
      p_amount: value.amount,
      p_category: value.category,
      p_note: value.note,
      p_occurred_on: value.occurredOn,
    }),
  );
}

/* ---------- Wish photos ---------- */

export async function uploadWishPhoto(blob: Blob): Promise<string> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("auth");
  const path = `${data.user.id}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from(WISH_BUCKET).upload(path, blob, { contentType: "image/jpeg" });
  if (error) throw error;
  return path;
}

export async function deleteWishPhoto(path: string) {
  await supabase.storage.from(WISH_BUCKET).remove([path]);
}

/* ---------- Bitcoin mining ---------- */

export interface Mining {
  id: string;
  name: string;
  invested_usd: number;
  mined_btc: number;
  withdrawn_btc: number;
  returned_btc: number;
  purchased_btc: number;
  purchased_usd: number;
  priced_mined_btc: number;
  mined_value_usd: number;
  note: string | null;
}

export const miningQuery = queryOptions({
  queryKey: ["mining"],
  queryFn: async (): Promise<Mining[]> => {
    const { data, error } = await supabase.from("mining").select("id, name, invested_usd, mined_btc, withdrawn_btc, returned_btc, purchased_btc, purchased_usd, priced_mined_btc, mined_value_usd, note").order("created_at");
    if (error) throw error;
    return (data ?? []).map((r) => ({ ...r, invested_usd: Number(r.invested_usd), mined_btc: Number(r.mined_btc), withdrawn_btc: Number(r.withdrawn_btc), returned_btc: Number(r.returned_btc), purchased_btc: Number(r.purchased_btc), purchased_usd: Number(r.purchased_usd), priced_mined_btc: Number(r.priced_mined_btc), mined_value_usd: Number(r.mined_value_usd) }));
  },
});

export const saveMining = (v: TablesInsert<"mining">, id?: string) =>
  check(id ? supabase.from("mining").update(v).eq("id", id) : supabase.from("mining").insert(v));
export const setMined = (id: string, mined: number) =>
  check(supabase.from("mining").update({ mined_btc: mined }).eq("id", id));
export const recordMining = (id: string, amount: number, kind: "add" | "withdraw" | "return") =>
  check(supabase.rpc("record_mining", { p_id: id, p_amount: amount, p_kind: kind }));

export const buyMiningBitcoin = (id: string, btc: number, usd: number) =>
  check(supabase.rpc("buy_mining_bitcoin", { p_id: id, p_btc: btc, p_usd: usd }));

export const recordPricedMining = (id: string, btc: number, price: number) =>
  check(supabase.rpc("record_priced_mining", { p_id: id, p_btc: btc, p_price: price }));

/* ---------- Custom categories ---------- */

export interface CustomCategory {
  id: string;
  kind: TxnKind;
  name: string;
  icon: string;
}

export const categoriesQuery = queryOptions({
  queryKey: ["categories"],
  queryFn: async (): Promise<CustomCategory[]> => {
    const { data, error } = await supabase.from("categories").select("id, kind, name, icon").order("created_at");
    if (error) throw error;
    return (data ?? []).map((r) => ({ ...r, kind: r.kind === "income" ? "income" : "expense" }));
  },
  staleTime: 5 * 60 * 1000,
});

export const saveCategory = (v: TablesInsert<"categories">) => check(supabase.from("categories").insert(v));

/* ---------- Month plan: mandatory payments ---------- */

export interface PlannedPayment {
  id: string;
  month: string;
  title: string;
  amount: number;
  currency: Currency;
  category: string;
  is_paid: boolean;
  transaction_id: string | null;
}

export function plannedQuery(month: string) {
  return queryOptions({
    queryKey: ["planned", month],
    queryFn: async (): Promise<PlannedPayment[]> => {
      const { data, error } = await supabase
        .from("planned_payments")
        .select("id, month, title, amount, currency, category, is_paid, transaction_id")
        .eq("month", month)
        .order("is_paid")
        .order("created_at");
      if (error) throw error;
      return (data ?? []).map((r) => ({ ...r, amount: Number(r.amount), currency: cur(r.currency) }));
    },
  });
}

export const savePlanned = (v: { month: string; title: string; amount: number; currency: Currency; category: string }, id?: string) =>
  check(id ? supabase.rpc("edit_planned_payment", { p_id: id, p_amount: v.amount, p_currency: v.currency, p_title: v.title, p_category: v.category }) : supabase.from("planned_payments").insert(v));

function dayInMonth(month: string): string {
  const now = new Date();
  const cm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  return month === cm ? `${cm}-${String(now.getDate()).padStart(2, "0")}` : `${month}-01`;
}

async function insertId(p: PromiseLike<{ data: { id: string } | null; error: unknown }>): Promise<string> {
  const { data, error } = await p;
  if (error || !data) throw error ?? new Error("insert");
  return data.id;
}

/** Ticking a planned payment records the expense; unticking removes it again. */
export async function togglePlannedPaid(p: PlannedPayment) {
  if (p.is_paid) {
    if (p.transaction_id) await check(supabase.from("transactions").delete().eq("id", p.transaction_id));
    await check(supabase.from("planned_payments").update({ is_paid: false, transaction_id: null }).eq("id", p.id));
    return;
  }
  const txId = await insertId(
    supabase
      .from("transactions")
      .insert({ kind: "expense", amount_exact: p.amount, currency: p.currency, category: p.category, note: p.title, occurred_on: dayInMonth(p.month) })
      .select("id")
      .single(),
  );
  await check(supabase.from("planned_payments").update({ is_paid: true, transaction_id: txId }).eq("id", p.id));
}

/** Copies last month's mandatory payments into this month (unpaid). */
export async function copyPlanned(from: PlannedPayment[], month: string, selectedIds: string[] = from.map((p) => p.id)) {
  const rows = plannedCopies(from, selectedIds, month);
  if (!rows.length) return;
  await check(supabase.from("planned_payments").insert(rows));
}

/* ---------- Monthly payments: planned income and Mishka's money ---------- */

export type RecurringKind = "income" | "kid";

export interface RecurringItem {
  id: string;
  kind: RecurringKind;
  name: string;
  person: string | null;
  amount: number;
  currency: Currency;
}

export interface RecurringMark {
  id: string;
  item_id: string;
  month: string;
  status: "paid" | "unpaid";
  amount: number;
  currency: Currency;
  transaction_id: string | null;
  debt_id: string | null;
  kid_entry_id: string | null;
}

export const recurringQuery = queryOptions({
  queryKey: ["recurring"],
  queryFn: async (): Promise<RecurringItem[]> => {
    const { data, error } = await supabase.from("recurring_items").select("id, kind, name, person, amount, currency").order("created_at");
    if (error) throw error;
    return (data ?? []).map((r) => ({
      ...r,
      kind: r.kind === "kid" ? "kid" : "income",
      amount: Number(r.amount),
      currency: cur(r.currency),
    }));
  },
});

export function marksQuery(month: string) {
  return queryOptions({
    queryKey: ["recurring-marks", month],
    queryFn: async (): Promise<RecurringMark[]> => {
      const { data, error } = await supabase
        .from("recurring_marks")
        .select("id, item_id, month, status, amount, currency, transaction_id, debt_id, kid_entry_id")
        .eq("month", month);
      if (error) throw error;
      return (data ?? []).map((r) => ({
        ...r,
        status: r.status === "paid" ? "paid" : "unpaid",
        amount: Number(r.amount),
        currency: cur(r.currency),
      }));
    },
  });
}

export const saveRecurring = (v: TablesInsert<"recurring_items">, id?: string) =>
  check(id ? supabase.from("recurring_items").update(v).eq("id", id) : supabase.from("recurring_items").insert(v));

/** Removes a month's mark together with the income, debt or capital entry it created. */
export async function clearMark(mark: RecurringMark) {
  if (mark.transaction_id) await check(supabase.from("transactions").delete().eq("id", mark.transaction_id));
  if (mark.debt_id) await check(supabase.from("debts").delete().eq("id", mark.debt_id));
  if (mark.kid_entry_id) await check(supabase.from("kid_capital").delete().eq("id", mark.kid_entry_id));
  await check(supabase.from("recurring_marks").delete().eq("id", mark.id));
}

/**
 * Marks a monthly payment for a month.
 * Planned income: paid → income operation, not paid → debt «Мне должны».
 * Mishka: paid → added to Mishka's capital.
 */
export async function markRecurring(
  item: RecurringItem,
  month: string,
  status: "paid" | "unpaid",
  amount: number,
  monthLabel: string,
  existing?: RecurringMark,
) {
  if (existing) await clearMark(existing);
  const note = `${item.name} · ${monthLabel}`;
  let transaction_id: string | null = null;
  let debt_id: string | null = null;
  let kid_entry_id: string | null = null;
  if (item.kind === "kid") {
    if (status === "paid") {
      kid_entry_id = await insertId(
        supabase.from("kid_capital").insert({ amount, currency: item.currency, note, occurred_on: dayInMonth(month) }).select("id").single(),
      );
    }
  } else if (status === "paid") {
    transaction_id = await insertId(
      supabase
        .from("transactions")
        .insert({ kind: "income", amount_exact: amount, currency: item.currency, category: "Другое", note: item.name, occurred_on: dayInMonth(month) })
        .select("id")
        .single(),
    );
  } else {
    debt_id = await insertId(
      supabase
        .from("debts")
        .insert({ direction: "owed_to_me", person: item.person || item.name, amount, currency: item.currency, note })
        .select("id")
        .single(),
    );
  }
  await check(
    supabase.from("recurring_marks").insert({
      item_id: item.id,
      month,
      status,
      amount,
      currency: item.currency,
      transaction_id,
      debt_id,
      kid_entry_id,
    }),
  );
}

/* ---------- Mishka's capital ---------- */

export interface KidCapitalEntry {
  id: string;
  occurred_on: string;
  amount: number;
  currency: Currency;
  note: string | null;
  usd_amount: number | null;
  converted_on: string | null;
  category: string | null;
  loan_id: string | null;
  transfer_holding_id: string | null;
  external_transfer: boolean;
}

export const kidQuery = queryOptions({
  queryKey: ["kid"],
  queryFn: async (): Promise<KidCapitalEntry[]> => {
    const { data, error } = await supabase
      .from("kid_capital")
      .select("id, occurred_on, amount, currency, note, usd_amount, converted_on, category, loan_id, transfer_holding_id, external_transfer")
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((r) => ({
      ...r,
      amount: Number(r.amount),
      currency: cur(r.currency),
      usd_amount: r.usd_amount == null ? null : Number(r.usd_amount),
    }));
  },
});

export const saveKidEntry = (v: TablesInsert<"kid_capital">, id?: string) =>
  check(id ? supabase.from("kid_capital").update(v).eq("id", id) : supabase.from("kid_capital").insert(v));
export const saveKidExpense = (value: { amount: number; currency: Currency; category: string; note: string; date: string }, id?: string) =>
  check(supabase.rpc("save_kid_expense", { ...(id ? { p_id: id } : { p_id: null as unknown as string }), p_amount: value.amount, p_currency: value.currency, p_category: value.category, p_note: value.note, p_date: value.date }));
export const setKidConverted = (id: string, usd: number | null, on: string | null) =>
  check(supabase.from("kid_capital").update({ usd_amount: usd, converted_on: on }).eq("id", id));

export interface KidLoan {
  id: string;
  person: string;
  amount: number;
  currency: Currency;
  issued_on: string;
  due_date: string | null;
  returned_on: string | null;
  note: string | null;
}

export const kidLoansQuery = queryOptions({
  queryKey: ["kid-loans"],
  queryFn: async (): Promise<KidLoan[]> => {
    const { data, error } = await supabase.from("kid_loans")
      .select("id, person, amount, currency, issued_on, due_date, returned_on, note")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((row) => ({ ...row, amount: Number(row.amount), currency: cur(row.currency) }));
  },
});

export const issueKidLoan = (value: { person: string; amount: number; currency: Currency; issuedOn: string; dueDate: string; note: string }) =>
  check(supabase.rpc("issue_kid_loan", { p_person: value.person, p_amount: value.amount, p_currency: value.currency,
    p_issued_on: value.issuedOn, p_due_date: value.dueDate || null as unknown as string, p_note: value.note }));
export const returnKidLoan = (id: string, date: string) =>
  check(supabase.rpc("return_kid_loan", { p_id: id, p_returned_on: date }));
