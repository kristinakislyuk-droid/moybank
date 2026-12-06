import type { Currency } from "./finance";

interface PlannedSource {
  id: string;
  title: string;
  amount: number;
  currency: Currency;
  category: string;
}

/** Chosen payments start unpaid in the new month without a linked expense. */
export function plannedCopies(items: PlannedSource[], selectedIds: string[], month: string) {
  const chosen = new Set(selectedIds);
  return items.filter((item) => chosen.has(item.id)).map((item) => ({ month, title: item.title, amount: item.amount, currency: item.currency, category: item.category, is_paid: false, transaction_id: null }));
}

export function stockPaymentCandidates<T extends { id: string; category: string; month: string; is_paid: boolean }>(items: T[], category: string, month: string): T[] {
  return items.filter((item) => !item.is_paid && item.category === category && item.month === month);
}