import { format, parseISO } from "date-fns";
import { ru } from "date-fns/locale";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import type { StockDividend } from "@/lib/dividends";
import { dividendReceivedTotal, formatMoney } from "@/lib/finance";

export function DividendHistory({ entries, onEdit }: { entries: StockDividend[]; onEdit: (entry: StockDividend) => void }) {
  const tickers = [...new Set(entries.map((entry) => entry.ticker))];
  return <div className="grid min-w-0 gap-2">
    <p className="flex flex-wrap justify-between gap-2 text-sm"><span>Всего получено дивидендов</span><span className="font-semibold text-income">{formatMoney(dividendReceivedTotal(entries), "RUB")}</span></p>
    {entries.length === 0 ? <p className="py-3 text-sm text-muted-foreground">Выплат пока нет</p> : <Accordion type="multiple" defaultValue={tickers.slice(0, 1)}>
      {tickers.map((ticker) => {
        const payments = entries.filter((entry) => entry.ticker === ticker);
        return <AccordionItem key={ticker} value={ticker}>
          <AccordionTrigger className="min-w-0 gap-3"><span className="grid min-w-0 gap-1"><span>{payments[0]?.stock_name ?? ticker} · {ticker}</span><span className="text-xs font-normal text-income">{formatMoney(dividendReceivedTotal(payments), "RUB")}</span></span></AccordionTrigger>
          <AccordionContent><ul className="divide-y">{payments.map((entry) => <li key={entry.id}><Button variant="ghost" className="grid h-auto w-full min-w-0 grid-cols-1 justify-start gap-1 rounded-none px-1 py-3 text-left" onClick={() => onEdit(entry)}>
            <span className="flex min-w-0 flex-wrap justify-between gap-2"><span>{format(parseISO(entry.paid_on), "d MMMM yyyy", { locale: ru })}</span><span className="text-income">{formatMoney(entry.amount, "RUB")}</span></span>
            <span className="text-xs font-normal text-muted-foreground">{new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 8 }).format(entry.quantity)} шт. · {new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 8 }).format(entry.per_share)} ₽ на акцию</span>
            {entry.note && <span className="text-xs font-normal text-muted-foreground">{entry.note}</span>}
          </Button></li>)}</ul></AccordionContent>
        </AccordionItem>;
      })}
    </Accordion>}
  </div>;
}