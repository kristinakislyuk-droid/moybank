import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesInsert } from "@/integrations/supabase/types";
import { isCurrency, type Currency } from "./finance";

export type Project = Tables<"projects">;
export type ProjectEntry = Omit<Tables<"project_entries">, "currency" | "kind"> & { currency: Currency; kind: "investment" | "income" };

export const projectsQuery = queryOptions({ queryKey: ["projects", "list"], queryFn: async (): Promise<Project[]> => {
  const { data, error } = await supabase.from("projects").select("*").order("created_at");
  if (error) throw error;
  return data ?? [];
} });
export const projectEntriesQuery = queryOptions({ queryKey: ["projects", "entries"], queryFn: async (): Promise<ProjectEntry[]> => {
  const { data, error } = await supabase.from("project_entries").select("*").order("occurred_on", { ascending: false }).order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => ({ ...row, amount: Number(row.amount), interest_pct: row.interest_pct == null ? null : Number(row.interest_pct), currency: isCurrency(row.currency) ? row.currency : "BYN", kind: row.kind === "income" ? "income" : "investment" }));
} });

async function check(query: PromiseLike<{ error: unknown }>) { const { error } = await query; if (error) throw error; }
export const saveProject = (value: TablesInsert<"projects">, id?: string) => check(id ? supabase.from("projects").update(value).eq("id", id) : supabase.from("projects").insert(value));
export const saveProjectEntry = (value: TablesInsert<"project_entries">, id?: string) => check(id ? supabase.from("project_entries").update(value).eq("id", id) : supabase.from("project_entries").insert(value));
export const deleteProject = (id: string) => check(supabase.from("projects").delete().eq("id", id));
export const deleteProjectEntry = (id: string) => check(supabase.from("project_entries").delete().eq("id", id));