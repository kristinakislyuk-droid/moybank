import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export class FormError extends Error {}

/** Save/delete with cache refresh, a toast and closing the drawer. */
export function useFormMutation(queryKey: string, fn: () => Promise<void>, success: string, onDone: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [queryKey] });
      void qc.invalidateQueries({ queryKey: ["trash"] });
      toast.success(success);
      onDone();
    },
    onError: (e) => toast.error(e instanceof FormError ? e.message : "Не удалось сохранить"),
  });
}

export const amountText = (n: number | null | undefined) => (n == null ? "" : String(n).replace(".", ","));
