import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown } from "lucide-react";
import { toast } from "sonner";
import { AmountField } from "@/components/budget/AmountField";
import { CategoryPicker } from "@/components/budget/CategoryPicker";
import { FormDrawer } from "@/components/budget/FormDrawer";
import { StockForm } from "@/components/budget/forms/StockForm";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useRates } from "@/hooks/use-rates";
import { debtsQuery, goalsQuery, holdingsQuery, kidQuery, miningQuery, quotesQuery, stocksQuery, wishesQuery } from "@/lib/data";
import { projectsQuery } from "@/lib/projects";
import { moveFinancialMoney } from "@/lib/financial-transfer";
import { debtTotal, formatMoney, parseAmount, parseProjectInterest, parseTransferAmount, stockPurchaseDebit, transferCredit, type Currency } from "@/lib/finance";
import { transferAccounts, transferTargets } from "@/lib/transfer";

const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
interface Props { open: boolean; onOpenChange: (open: boolean) => void; initialSource?: string | undefined }

export function TransferDrawer({ open, onOpenChange, initialSource }: Props) {
  const qc = useQueryClient();
  const { rates, note: ratesNote } = useRates();
  const { data: goals = [], isLoading: goalsLoading } = useQuery({ ...goalsQuery, enabled: open });
  const { data: holdings = [], isLoading: holdingsLoading } = useQuery({ ...holdingsQuery, enabled: open });
  const { data: kid = [], isLoading: kidLoading } = useQuery({ ...kidQuery, enabled: open });
  const { data: projects = [], isLoading: projectsLoading } = useQuery({ ...projectsQuery, enabled: open });
  const { data: mining = [], isLoading: miningLoading } = useQuery({ ...miningQuery, enabled: open });
  const { data: stocks = [], isLoading: stocksLoading } = useQuery({ ...stocksQuery, enabled: open });
  const { data: debts = [], isLoading: debtsLoading } = useQuery({ ...debtsQuery, enabled: open });
  const { data: wishes = [], isLoading: wishesLoading } = useQuery({ ...wishesQuery, enabled: open });
  const { data: quotes } = useQuery({ ...quotesQuery(stocks.map((stock) => stock.ticker)), enabled: open && stocks.length > 0 });
  const sections = useMemo(() => ({ projects, mining, stocks, debts, wishes }), [projects, mining, stocks, debts, wishes]);
  const accounts = useMemo(() => transferAccounts(goals, holdings, kid, sections), [goals, holdings, kid, sections]);
  const [sourceKey, setSourceKey] = useState("");
  const [destinationKey, setDestinationKey] = useState("");
  const [amount, setAmount] = useState("");
  const [salePrice, setSalePrice] = useState("");
  const [projectCurrency, setProjectCurrency] = useState<Currency>("BYN");
  const [category, setCategory] = useState("Жильё");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(todayIso());
  const [person, setPerson] = useState("");
  const [interest, setInterest] = useState("");
  const [stockOpen, setStockOpen] = useState(false);
  const [stockSource, setStockSource] = useState("");
  const [stockCurrency, setStockCurrency] = useState<Currency>("BYN");
  useEffect(() => {
    if (!open) return;
    setSourceKey(""); setDestinationKey(""); setAmount(""); setSalePrice(""); setProjectCurrency("BYN"); setCategory("Жильё"); setNote(""); setPerson(""); setInterest(""); setDate(todayIso());
  }, [open, initialSource]);
  useEffect(() => {
    if (!open || sourceKey || !accounts.length) return;
    const selected = accounts.find((account) => account.key === initialSource || (initialSource === "kid" && account.kind === "kid")) ?? accounts.find((account) => account.section === "Монетки") ?? accounts[0];
    if (selected) setSourceKey(selected.key);
  }, [open, sourceKey, accounts, initialSource]);
  const selectedSource = accounts.find((account) => account.key === sourceKey);
  const source = selectedSource?.kind === "project" ? { ...selectedSource, currency: projectCurrency } : selectedSource;
  const destinations = source ? transferTargets(accounts, source, sections) : [];
  const destination = destinations.find((target) => target.key === destinationKey);
  const sourceStock = source?.kind === "stock" ? stocks.find((stock) => stock.id === source.id) : null;
  const quotedSalePrice = sourceStock ? quotes?.quotes[sourceStock.ticker]?.price ?? null : null;
  useEffect(() => { if (!salePrice && quotedSalePrice != null) setSalePrice(String(quotedSalePrice).replace(".", ",")); }, [sourceKey, quotedSalePrice, salePrice]);
  const value = source ? parseTransferAmount(amount, source.kind === "stock" ? "BTC" : source.currency, source.balance) : null;
  const price = parseAmount(salePrice, "RUB");
  const debit = source?.kind === "stock" ? value != null && price != null ? stockPurchaseDebit(value, price, "RUB", null) : null : value;
  const credit = source && destination && debit != null ? transferCredit(debit, source.currency, destination.currency, rates) : null;
  const buyingStocks = destination?.kind === "stocks";
  const buyingBitcoin = destination?.kind === "mining";
  const bitcoinCredit = source && debit != null ? transferCredit(debit, source.currency, "BTC", rates) : null;
  const isExpense = destination?.kind === "expense" || destination?.kind === "wish";
  const loading = goalsLoading || holdingsLoading || kidLoading || projectsLoading || miningLoading || stocksLoading || debtsLoading || wishesLoading;
  const save = useMutation({
    mutationFn: async () => {
      if (!source || !destination) throw new Error("DESTINATION_NOT_FOUND");
      if (value == null || credit == null || (buyingBitcoin && bitcoinCredit == null)) throw new Error("INVALID_AMOUNT");
      if ((source.currency !== destination.currency || buyingBitcoin) && !rates) throw new Error("INVALID_RATE");
      const percentage = parseProjectInterest(interest);
      if (interest.trim() && percentage == null) throw new Error("INVALID_INTEREST");
      if (destination.kind === "new-debt" && !person.trim()) throw new Error("INVALID_PERSON");
      await moveFinancialMoney({ sourceKind: source.kind, sourceId: source.id, sourceCurrency: source.currency, target: destination, amount: value, rates, ...(price != null ? { salePrice: price } : {}), date, note: note.trim(), category, ...(person.trim() ? { person: person.trim() } : {}), ...(percentage != null ? { interest: percentage } : {}) });
    },
    onSuccess: async () => {
      await Promise.all(["goals", "holdings", "kid", "transactions", "projects", "mining", "mining-entries", "stocks", "debts", "wishes", "planned"].map((key) => qc.invalidateQueries({ queryKey: [key] })));
      toast.success(isExpense ? "Деньги списаны, расход записан" : "Перевод выполнен"); onOpenChange(false);
    },
    onError: (error) => {
      const message = typeof error === "object" && error != null && "message" in error ? String(error.message) : "";
      toast.error(message.includes("NOT_ENOUGH") || message.includes("INVALID_AMOUNT") ? "Проверьте сумму и остаток источника" : message.includes("FULL_REPAYMENT") ? "Укажите полную сумму долга с процентами и правильную дату возврата" : message.includes("INVALID_PERSON") ? "Укажите, кому даёте в долг" : message.includes("INVALID_INTEREST") ? "Процент должен быть не меньше нуля" : message.includes("SAME_ACCOUNT") ? "Выберите другое направление" : message.includes("INVALID_RATE") ? "Дождитесь текущих курсов" : "Не удалось выполнить перевод");
    },
  });
  return <>
    <FormDrawer open={open} onOpenChange={onOpenChange} title="Перевести деньги" onSubmit={() => { if (buyingStocks && source) { setStockSource(source.key); setStockCurrency(source.currency); onOpenChange(false); setStockOpen(true); } else save.mutate(); }} saving={save.isPending} submitLabel={buyingStocks ? "Продолжить покупку акций" : isExpense ? "Списать в расход" : "Перевести"} submitDisabled={!source || !destination || loading || (!buyingStocks && (credit == null || (buyingBitcoin && bitcoinCredit == null)))}>
      {loading ? <p className="py-4 text-center text-sm text-muted-foreground">Загружаю ваши разделы…</p> : !accounts.length ? <p className="py-4 text-sm text-muted-foreground">Сначала добавьте счёт, копилку или проект.</p> : <>
        <div className="grid min-w-0 gap-2"><Label htmlFor="transfer-source">Откуда</Label><Select value={sourceKey} onValueChange={(key) => { setSourceKey(key); setDestinationKey(""); setSalePrice(""); const account = accounts.find((item) => item.key === key); setAmount(account?.kind === "debt" ? String(account.balance).replace(".", ",") : ""); }}><SelectTrigger id="transfer-source" className="min-h-12 w-full min-w-0 bg-card"><SelectValue placeholder="Выберите источник" /></SelectTrigger><SelectContent>{accounts.map((account) => <SelectItem key={account.key} value={account.key}>{account.section} · {account.name}{account.kind === "project" ? "" : account.kind === "stock" ? ` — ${account.balance} шт.` : ` — ${formatMoney(account.balance, account.currency)}`}</SelectItem>)}</SelectContent></Select></div>
        <div className="flex justify-center text-muted-foreground" aria-hidden="true"><ArrowDown className="size-5" /></div>
        <div className="grid min-w-0 gap-2"><Label htmlFor="transfer-destination">Куда</Label><Select value={destinationKey} onValueChange={(key) => { setDestinationKey(key); const debt = debts.find((item) => `debt:${item.id}` === key && item.direction === "i_owe"); if (debt && source && source.kind !== "stock") { const payment = transferCredit(debtTotal(debt.amount, debt.interest_pct), debt.currency, source.currency, rates); if (payment != null) setAmount(String(payment).replace(".", ",")); } }}><SelectTrigger id="transfer-destination" className="min-h-12 w-full min-w-0 bg-card"><SelectValue placeholder="Выберите раздел" /></SelectTrigger><SelectContent>{destinations.map((target) => <SelectItem key={target.key} value={target.key}>{target.section} · {target.name} · {target.currency}</SelectItem>)}</SelectContent></Select></div>
        {!buyingStocks && source && <>
          {source.kind === "stock" ? <><div className="grid gap-2"><Label htmlFor="transfer-amount">Сколько акций продать</Label><Input id="transfer-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></div><AmountField id="transfer-sale-price" label="Цена продажи 1 акции" value={salePrice} onChange={setSalePrice} currency="RUB" size="md" /></> : <AmountField id="transfer-amount" label={source.kind === "project" ? "Получено из проекта" : source.kind === "debt" ? "Полный возврат долга" : "Сумма"} value={amount} onChange={setAmount} currency={source.currency} {...(source.kind === "project" ? { onCurrency: setProjectCurrency } : {})} />}
          {destination && <div className="grid min-w-0 gap-1 rounded-lg bg-accent p-3 text-accent-foreground" aria-live="polite"><p className="text-sm font-medium">{buyingBitcoin ? "Будет куплено" : isExpense ? "Сумма оплаты" : "Будет зачислено"}: {buyingBitcoin ? bitcoinCredit == null ? "—" : formatMoney(bitcoinCredit, "BTC") : credit == null ? "—" : formatMoney(credit, destination.currency)}</p>{buyingBitcoin && credit != null && <p className="text-xs">Потрачено: {formatMoney(credit, "USD")}</p>}{(source.currency !== destination.currency || buyingBitcoin) && <p className="text-xs">{ratesNote}</p>}</div>}
          {destination?.kind === "new-debt" && <div className="grid gap-2"><Label htmlFor="transfer-person">Кому дали в долг</Label><Input id="transfer-person" value={person} onChange={(e) => setPerson(e.target.value)} maxLength={60} /></div>}
          {(destination?.kind === "project" || destination?.kind === "new-debt") && <div className="grid gap-2"><Label htmlFor="transfer-interest">Разовый процент, %</Label><Input id="transfer-interest" inputMode="decimal" value={interest} onChange={(e) => setInterest(e.target.value)} placeholder="Необязательно" /></div>}
          {isExpense && <CategoryPicker kind="expense" value={category} onChange={setCategory} />}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><div className="grid min-w-0 gap-2"><Label htmlFor="transfer-date">Дата</Label><Input id="transfer-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div><div className="grid min-w-0 gap-2"><Label htmlFor="transfer-note">Комментарий</Label><Input id="transfer-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} /></div></div>
        </>}
      </>}
    </FormDrawer>
    <StockForm open={stockOpen} onOpenChange={setStockOpen} editing={null} initialSource={stockSource} initialSourceCurrency={stockCurrency} />
  </>;
}
