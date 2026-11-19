import { useQuery } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { ru } from "date-fns/locale";
import { ratesQuery } from "@/lib/transactions";

/** Current exchange rates plus a short line explaining where they come from. */
export function useRates() {
  const { data, isLoading } = useQuery(ratesQuery);
  const rates = data?.rates ?? null;
  const note = isLoading
    ? "Загружаю курсы…"
    : rates
      ? `По курсу Нацбанка РБ${data?.date ? ` на ${format(parseISO(data.date), "d MMMM", { locale: ru })}` : ""}, биткоин — по бирже`
      : "Курсы сейчас недоступны — попробуйте позже";
  return { rates, note };
}
