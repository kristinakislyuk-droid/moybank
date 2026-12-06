import { formatMoney, investmentIncome, investmentPrincipalAndIncome, type InvestmentYield } from "@/lib/finance";

export function InvestmentIncome({ value }: { value: InvestmentYield }) {
  const income = investmentIncome(value);
  if (!income) return null;
  const withPrincipal = investmentPrincipalAndIncome(value);
  return (
    <dl className="grid min-w-0 grid-cols-1 gap-1 text-sm">
      <div className="flex flex-wrap justify-between gap-x-3"><dt className="text-muted-foreground">Начисленный доход</dt><dd className="font-semibold">{formatMoney(income.accrued, value.currency)}</dd></div>
      <div className="flex flex-wrap justify-between gap-x-3"><dt className="text-muted-foreground">Получено дохода</dt><dd>{formatMoney(income.received, value.currency)}</dd></div>
      <div className="flex flex-wrap justify-between gap-x-3"><dt>Мне должны доход</dt><dd className="font-semibold text-income">{formatMoney(income.owed, value.currency)}</dd></div>
      {withPrincipal != null && <div className="flex flex-wrap justify-between gap-x-3"><dt className="text-muted-foreground">Вложено + невыплаченный доход</dt><dd className="font-semibold">{formatMoney(withPrincipal, value.currency)}</dd></div>}
    </dl>
  );
}