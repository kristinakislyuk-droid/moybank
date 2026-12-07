import type { ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatMoney, type Currency } from "@/lib/finance";

export const chartColors = { income: "var(--income)", expense: "var(--expense)", debt: "var(--chart-5)", investment: "var(--chart-4)", profit: "var(--chart-3)" };
const palette = [chartColors.income, chartColors.expense, chartColors.investment, chartColors.profit, chartColors.debt];
const tooltipStyle = { background: "var(--popover)", color: "var(--popover-foreground)", borderColor: "var(--border)", borderRadius: 8, maxWidth: 260 };
const tickStyle = { fill: "var(--muted-foreground)", fontSize: 11 };
const compact = (value: number) => new Intl.NumberFormat("ru-RU", { notation: "compact", maximumFractionDigits: 2 }).format(value);
export const monthLabel = (value: string) => new Intl.DateTimeFormat("ru-RU", { month: "short" }).format(new Date(`${value}-01T12:00:00`));
export type ChartMetric = { key: string; name: string; color: string };

export function ChartSection({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return <section className="grid min-w-0 gap-4 border-t pt-5"><h2 className="font-display text-lg font-semibold">{title}</h2>{note && <p className="text-sm text-muted-foreground">{note}</p>}{children}</section>;
}

export function TimeChart({ data, metrics, currency, lines = false }: { data: Record<string, unknown>[]; metrics: ChartMetric[]; currency: Currency; lines?: boolean }) {
  const axes = [<CartesianGrid key="grid" stroke="var(--border)" vertical={false} />, <XAxis key="x" dataKey="month" tickFormatter={monthLabel} tick={tickStyle} tickLine={false} axisLine={false} />, <YAxis key="y" width={48} tickFormatter={compact} tick={tickStyle} tickLine={false} axisLine={false} />, <Tooltip key="tooltip" labelFormatter={(label) => new Intl.DateTimeFormat("ru-RU", { month: "long", year: "numeric" }).format(new Date(`${String(label)}-01T12:00:00`))} formatter={(value) => formatMoney(Number(value), currency)} contentStyle={tooltipStyle} />, <Legend key="legend" wrapperStyle={{ fontSize: 12 }} />, <ReferenceLine key="zero" y={0} stroke="var(--border)" />];
  return <div className="h-64 min-w-0 w-full" role="img" aria-label={metrics.map((m) => m.name).join(", ") + " по месяцам"}><ResponsiveContainer width="100%" height="100%">{lines ? <LineChart data={data} margin={{ top: 12, right: 12, bottom: 0, left: 0 }}>{axes}{metrics.map((m) => <Line key={m.key} type="linear" dataKey={m.key} name={m.name} stroke={m.color} strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={false} />)}</LineChart> : <BarChart data={data} margin={{ top: 12, right: 12, bottom: 0, left: 0 }}>{axes}{metrics.map((m) => <Bar key={m.key} dataKey={m.key} name={m.name} fill={m.color} radius={[3, 3, 0, 0]} isAnimationActive={false} />)}</BarChart>}</ResponsiveContainer></div>;
}

export function DonutChart({ items, currency, label }: { items: { name: string; value: number }[]; currency: Currency; label: string }) {
  const positive = items.filter((item) => item.value > 0);
  if (!positive.length) return <p className="py-8 text-center text-sm text-muted-foreground">Нет записей для диаграммы</p>;
  return <div className="grid min-w-0 gap-3"><div className="h-52 min-w-0" role="img" aria-label={label}><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={positive} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="90%" paddingAngle={2} stroke="var(--background)" isAnimationActive={false}>{positive.map((item, index) => <Cell key={item.name} fill={palette[index % palette.length]} />)}</Pie><Tooltip formatter={(value) => formatMoney(Number(value), currency)} contentStyle={tooltipStyle} /></PieChart></ResponsiveContainer></div><ul className="grid min-w-0 gap-2">{positive.map((item, index) => <li key={item.name} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2 text-sm"><svg width="10" height="10" className="mt-1" aria-hidden="true"><circle cx="5" cy="5" r="5" fill={palette[index % palette.length]} /></svg><div className="flex min-w-0 flex-wrap justify-between gap-x-3 gap-y-1"><span>{item.name}</span><span className="font-semibold">{formatMoney(item.value, currency)}</span></div></li>)}</ul></div>;
}

export function ComparisonChart({ data, metrics, currency }: { data: { name: string; [key: string]: unknown }[]; metrics: ChartMetric[]; currency: Currency }) {
  return <div className="grid min-w-0 gap-4">{data.map((row) => <div key={row.name} className="grid min-w-0 gap-1"><h3 className="text-sm font-semibold">{row.name}</h3><div className="h-24 min-w-0" role="img" aria-label={row.name}><ResponsiveContainer width="100%" height="100%"><BarChart data={[row]} layout="vertical" margin={{ left: 0, right: 12 }}><XAxis type="number" tickFormatter={compact} tick={tickStyle} /><YAxis type="category" dataKey="name" hide /><Tooltip formatter={(value) => formatMoney(Number(value), currency)} contentStyle={tooltipStyle} /><ReferenceLine x={0} stroke="var(--border)" />{metrics.map((m) => <Bar key={m.key} dataKey={m.key} name={m.name} fill={m.color} isAnimationActive={false} />)}</BarChart></ResponsiveContainer></div><dl className="grid summary-grid gap-2 text-xs">{metrics.map((m) => <div key={m.key}><dt className="text-muted-foreground">{m.name}</dt><dd className="mt-1 font-semibold">{row[m.key] == null ? "Нет данных" : formatMoney(Number(row[m.key]), currency)}</dd></div>)}</dl></div>)}</div>;
}