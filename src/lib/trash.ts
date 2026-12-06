import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type DeletedRecord = Tables<"recycle_bin">;

export const trashQuery = queryOptions({
  queryKey: ["trash"],
  queryFn: async (): Promise<DeletedRecord[]> => {
    const { data, error } = await supabase.from("recycle_bin").select("*").order("deleted_at", { ascending: false });
    if (error) throw error;
    return data ?? [];
  },
});

export async function restoreDeletedRecord(id: string) {
  const { error } = await supabase.rpc("restore_deleted_record", { p_id: id });
  if (error) throw error;
}

export function snapshotOf(record: DeletedRecord): Record<string, unknown> {
  const value = record.snapshot;
  return value != null && typeof value === "object" && !Array.isArray(value) ? value : {};
}