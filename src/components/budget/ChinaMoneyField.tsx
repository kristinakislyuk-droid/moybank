import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CHINA_CURRENCIES, isChinaCurrency, type ChinaCurrency } from "@/lib/finance";

export function ChinaMoneyField({ id, label, value, onChange, currency, onCurrency }: { id: string; label: string; value: string; onChange: (value: string) => void; currency: ChinaCurrency; onCurrency: (value: ChinaCurrency) => void }) {
  return <div className="grid min-w-0 gap-2"><Label htmlFor={id}>{label}</Label><div className="grid grid-cols-[minmax(0,1fr)_5.5rem] gap-2"><Input id={id} inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} /><Select value={currency} onValueChange={(v) => { if (isChinaCurrency(v)) onCurrency(v); }}><SelectTrigger aria-label={`Валюта: ${label}`}><SelectValue /></SelectTrigger><SelectContent>{CHINA_CURRENCIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select></div></div>;
}