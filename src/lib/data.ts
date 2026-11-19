import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert } from "@/integrations/supabase/types";
import { isCurrency, type Currency } from "./finance";
import { getMoexQuotes } from "./moex.functions";

const cur = (c: string): Currency => (isCurrency(c) ? c : "BYN");

export interface Goal {
  id: string;
  name: string;
  target_amount: number;
  saved_amount: number;
  currency: Currency;
  deadline: string | null;
}

export interface Holding {
  id: string;
  kind: "savings" | "investment";
  name: string;
  amount: number;
  invested: number | null;
  currency: Currency;
  note: string | null;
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
}

export const goalsQuery = queryOptions({
  queryKey: ["goals"],
  queryFn: async (): Promise<Goal[]> => {
    const { data, error } = await supabase
      .from("savings_goals")
      .select("id, name, target_amount, saved_amount, currency, deadline")
      .order("created_at");
    if (error) throw error;
    return (data ?? []).map((r) => ({
      ...r,
      target_amount: Number(r.target_amount),
      saved_amount: Number(r.saved_amount),
      currency: cur(r.currency),
    }));
  },
});

export const holdingsQuery = queryOptions({
  queryKey: ["holdings"],
  queryFn: async (): Promise<Holding[]> => {
    const { data, error } = await supabase
      .from("holdings")
      .select("id, kind, name, amount, invested, currency, note")
      .order("created_at");
    if (error) throw error;
    return (data ?? []).map((r) => ({
      ...r,
      kind: r.kind === "investment" ? "investment" : "savings",
      amount: Number(r.amount),
      invested: r.invested == null ? null : Number(r.invested),
      currency: cur(r.currency),
    }));
  },
});

export const wishesQuery = queryOptions({
  queryKey: ["wishes"],
  queryFn: async (): Promise<Wish[]> => {
    const { data, error } = await supabase
      .from("wishes")
      .select("id, title, price, currency, priority, link, note, is_done")
      .order("priority")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((r) => ({
      ...r,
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
      .select("id, direction, person, amount, currency, due_date, note, is_settled")
      .order("is_settled")
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((r) => ({
      ...r,
      direction: r.direction === "i_owe" ? "i_owe" : "owed_to_me",
      amount: Number(r.amount),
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
export const setDebtSettled = (id: string, settled: boolean) =>
  check(supabase.from("debts").update({ is_settled: settled }).eq("id", id));

export const removeRow = (table: "savings_goals" | "holdings" | "wishes" | "debts" | "stocks", id: string) =>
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
    queryFn: () => getMoexQuotes({ data: { tickers: list } }),
    staleTime: 60 * 1000,
    refetchInterval: 60 * 1000,
  });
}

export const saveStock = (v: TablesInsert<"stocks">, id?: string) =>
  check(id ? supabase.from("stocks").update(v).eq("id", id) : supabase.from("stocks").insert(v));
