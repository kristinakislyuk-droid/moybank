import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { ru } from "date-fns/locale";
import { FileSpreadsheet } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { FormDrawer, Segmented } from "@/components/budget/FormDrawer";
import { quotesQuery, stocksQuery } from "@/lib/data";
import { downloadReport, type ExportPeriod } from "@/lib/export";
import { monthRange, type Currency, type Rates } from "@/lib/finance";

type Range = "month" | "year" | "all";

/** Lets the owner pick a period and downloads an Excel report. */
export function ExportDrawer({
  open,
  onOpenChange,
  month,
  currency,
  rates,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  month: string;
  currency: Currency;
  rates: Rates | null;
}) {
  const [range, setRange] = useState<Range>("month");
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const { data: stocks = [] } = useQuery({ ...stocksQuery, enabled: open });
  const { data: quotes } = useQuery({ ...quotesQuery(stocks.map((s) => s.ticker)), enabled: open && stocks.length > 0 });

  const year = month.slice(0, 4);
  const monthName = format(parseISO(`${month}-01`), "LLLL yyyy", { locale: ru });

  function period(): ExportPeriod {
    if (range === "month") return { ...monthRange(month), label: monthName };
    if (range === "year") return { from: `${year}-01-01`, to: `${year}-12-31`, label: `${year} год` };
    return { from: null, to: null, label: "всё время" };
  }

  async function run() {
    setBusy(true);
    try {
      const q: Record<string, number | null> = {};
      for (const [t, v] of Object.entries(quotes?.quotes ?? {})) q[t] = v?.price ?? null;
      await downloadReport(qc, period(), currency, rates, q);
      toast.success("Отчёт скачан");
      onOpenChange(false);
    } catch (e) {
      console.error(e);
      toast.error("Не удалось собрать отчёт");
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormDrawer open={open} onOpenChange={onOpenChange} title="Финансовый отчёт" onSubmit={() => void run()} saving={busy} submitLabel="Скачать Excel">
      <p className="-mt-3 text-sm text-muted-foreground">
        Таблица Excel: сводка, все операции, расходы по категориям, план платежей, накопления, долги и капитал Мишки. Итоги — в {currency}.
      </p>
      <Segmented
        value={range}
        onChange={setRange}
        options={[
          { value: "month", label: monthName },
          { value: "year", label: `${year} год` },
          { value: "all", label: "Всё время" },
        ]}
      />
      <div className="flex items-center gap-3 rounded-2xl bg-secondary p-4 text-sm">
        <FileSpreadsheet className="size-6 shrink-0 text-income" />
        Файл откроется в Excel, Google Таблицах или Numbers.
      </div>
    </FormDrawer>
  );
}
