import type { QueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { ru } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { debtsQuery, goalsQuery, holdingsQuery, kidQuery, kidLoansQuery, miningQuery, stocksQuery } from "./data";
import { byCategory, convert, debtTotal, isCurrency, summarize, miningBalance, miningInvested, investmentIncome, type Currency, type Rates, type Txn, type TxnKind } from "./finance";

export type ExportPeriod = { from: string | null; to: string | null; label: string };

async function fetchTxns(period: ExportPeriod): Promise<Txn[]> {
  const out: Txn[] = [];
  for (let page = 0; page < 50; page++) {
    let q = supabase
      .from("transactions")
      .select("id, kind, amount, amount_exact, currency, category, note, occurred_on")
      .order("occurred_on")
      .order("created_at")
      .range(page * 1000, page * 1000 + 999);
    if (period.from) q = q.gte("occurred_on", period.from);
    if (period.to) q = q.lte("occurred_on", period.to);
    const { data, error } = await q;
    if (error) throw error;
    for (const { amount_exact, ...r } of data ?? []) {
      out.push({ ...r, amount: Number(amount_exact ?? r.amount), kind: r.kind as TxnKind, currency: isCurrency(r.currency) ? r.currency : "BYN" });
    }
    if ((data ?? []).length < 1000) break;
  }
  return out;
}

async function fetchPlanned(period: ExportPeriod) {
  let q = supabase.from("planned_payments").select("month, title, amount, currency, category, is_paid").order("month").order("created_at");
  if (period.from) q = q.gte("month", period.from.slice(0, 7));
  if (period.to) q = q.lte("month", period.to.slice(0, 7));
  const { data, error } = await q;
  if (error) throw error;
  return data ?? [];
}

const KIND_RU = { income: "Доход", expense: "Расход" } as const;
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Builds an Excel report for the period and downloads it in the browser. */
export async function downloadReport(qc: QueryClient, period: ExportPeriod, currency: Currency, rates: Rates | null, quotes: Record<string, number | null>) {
  const [{ default: ExcelJS }, txns, planned, goals, holdings, stocks, mining, debts, kid, kidLoans] = await Promise.all([
    import("exceljs"),
    fetchTxns(period),
    fetchPlanned(period),
    qc.fetchQuery(goalsQuery),
    qc.fetchQuery(holdingsQuery),
    qc.fetchQuery(stocksQuery),
    qc.fetchQuery(miningQuery),
    qc.fetchQuery(debtsQuery),
    qc.fetchQuery(kidQuery),
    qc.fetchQuery(kidLoansQuery),
  ]);
  const conv = (amount: number, from: Currency) => (rates ? r2(convert(amount, from, currency, rates)) : null);

  const wb = new ExcelJS.Workbook();
  wb.creator = "Банк";
  const head = (ws: import("exceljs").Worksheet, cols: { header: string; key: string; width: number }[]) => {
    ws.columns = cols;
    ws.getRow(1).font = { bold: true };
    ws.views = [{ state: "frozen", ySplit: 1 }];
  };

  // Summary
  const sum = rates ? summarize(txns, currency, rates) : null;
  const s = wb.addWorksheet("Сводка");
  s.columns = [{ width: 34 }, { width: 22 }];
  s.addRows([
    ["Финансовый отчёт «Банк»"],
    ["Период", period.label],
    ["Валюта итогов", currency],
    ["Сформирован", format(new Date(), "d MMMM yyyy, HH:mm", { locale: ru })],
    [],
    ["Доходы", sum?.income ?? "нет курсов"],
    ["Расходы", sum?.expense ?? "нет курсов"],
    ["Остаток", sum?.balance ?? "нет курсов"],
    ["Операций", txns.length],
  ]);
  s.getRow(1).font = { bold: true, size: 14 };

  // Operations
  const o = wb.addWorksheet("Операции");
  head(o, [
    { header: "Дата", key: "date", width: 12 },
    { header: "Тип", key: "kind", width: 10 },
    { header: "Категория", key: "cat", width: 18 },
    { header: "Комментарий", key: "note", width: 30 },
    { header: "Сумма", key: "amount", width: 14 },
    { header: "Валюта", key: "cur", width: 8 },
    { header: `Сумма, ${currency}`, key: "conv", width: 14 },
  ]);
  for (const t of txns) {
    o.addRow({
      date: parseISO(t.occurred_on),
      kind: KIND_RU[t.kind],
      cat: t.category,
      note: t.note ?? "",
      amount: t.kind === "expense" ? -t.amount : t.amount,
      cur: t.currency,
      conv: conv(t.kind === "expense" ? -t.amount : t.amount, t.currency),
    });
  }
  o.getColumn("date").numFmt = "dd.mm.yyyy";

  // Categories
  if (rates) {
    const c = wb.addWorksheet("Расходы по категориям");
    head(c, [
      { header: "Категория", key: "cat", width: 22 },
      { header: `Сумма, ${currency}`, key: "total", width: 16 },
      { header: "Доля", key: "share", width: 10 },
    ]);
    for (const x of byCategory(txns, "expense", currency, rates)) c.addRow({ cat: x.category, total: x.total, share: x.share });
    c.getColumn("share").numFmt = "0%";

    const months = new Map<string, Txn[]>();
    for (const t of txns) months.set(t.occurred_on.slice(0, 7), [...(months.get(t.occurred_on.slice(0, 7)) ?? []), t]);
    if (months.size > 1) {
      const m = wb.addWorksheet("По месяцам");
      head(m, [
        { header: "Месяц", key: "m", width: 16 },
        { header: "Доходы", key: "i", width: 14 },
        { header: "Расходы", key: "e", width: 14 },
        { header: "Остаток", key: "b", width: 14 },
      ]);
      for (const [key, list] of months) {
        const v = summarize(list, currency, rates);
        m.addRow({ m: format(parseISO(`${key}-01`), "LLLL yyyy", { locale: ru }), i: v.income, e: v.expense, b: v.balance });
      }
    }
  }

  // Plan
  if (planned.length) {
    const p = wb.addWorksheet("План платежей");
    head(p, [
      { header: "Месяц", key: "m", width: 10 },
      { header: "Платёж", key: "t", width: 26 },
      { header: "Категория", key: "c", width: 16 },
      { header: "Сумма", key: "a", width: 12 },
      { header: "Валюта", key: "cur", width: 8 },
      { header: "Оплачено", key: "paid", width: 10 },
    ]);
    for (const x of planned) p.addRow({ m: x.month, t: x.title, c: x.category, a: Number(x.amount), cur: x.currency, paid: x.is_paid ? "да" : "нет" });
  }

  // Savings and investments (current state)
  const sv = wb.addWorksheet("Накопления");
  head(sv, [
    { header: "Раздел", key: "kind", width: 20 },
    { header: "Название", key: "name", width: 26 },
    { header: "Сумма", key: "amount", width: 14 },
    { header: "Валюта", key: "cur", width: 8 },
    { header: "Цель / вложено", key: "extra", width: 16 },
    { header: `Сейчас, ${currency}`, key: "conv", width: 14 },
    { header: "Процент", key: "pct", width: 12 },
    { header: "Выплата за период", key: "payout", width: 18 },
    { header: "Период", key: "period", width: 14 },
    { header: "Число периодов", key: "periods", width: 16 },
    { header: "Начисленный доход", key: "accrued", width: 18 },
    { header: "Получено дохода", key: "received", width: 18 },
    { header: "Должны доход", key: "owed", width: 18 },
  ]);
  const GOAL_RU = { goal: "Копилка", cushion: "Подушка безопасности", coins: "Копилка монетками" } as const;
  for (const g of goals) sv.addRow({ kind: GOAL_RU[g.kind], name: g.name, amount: g.saved_amount, cur: g.currency, extra: g.target_amount || "", conv: conv(g.saved_amount, g.currency) });
  for (const h of holdings) {
    const income = investmentIncome(h);
    sv.addRow({ kind: h.kind === "savings" ? "Сбережения" : "Инвестиции", name: h.name, amount: h.amount, cur: h.currency, extra: h.invested ?? "", conv: conv(h.amount, h.currency), pct: h.interest_pct ?? "", payout: h.payout_amount ?? "", period: income ? ({ once: "Разово", month: "Месяц", year: "Год" }[h.yield_period]) : "", periods: income ? h.yield_periods : "", accrued: income?.accrued ?? "", received: income?.received ?? "", owed: income?.owed ?? "" });
  }
  for (const m of mining) {
    const balance = miningBalance(m.mined_btc, m.withdrawn_btc, m.returned_btc, m.purchased_btc);
    sv.addRow({ kind: "Майнинг — остаток", name: m.name, amount: balance, cur: "BTC", extra: `${miningInvested(m.invested_usd, m.purchased_usd)} USD`, conv: conv(balance, "BTC") });
  }
  for (const st of stocks) {
    const price = quotes[st.ticker] ?? null;
    const value = price != null ? r2(price * st.quantity) : null;
    sv.addRow({ kind: "Акции Мосбиржи", name: `${st.ticker} × ${st.quantity}`, amount: value ?? "", cur: "RUB", extra: st.avg_price != null ? r2(st.avg_price * st.quantity) : "", conv: value != null ? conv(value, "RUB") : "" });
  }

  // Debts
  const d = wb.addWorksheet("Долги");
  head(d, [
    { header: "Кто", key: "who", width: 20 },
    { header: "Тип", key: "dir", width: 14 },
    { header: "Сумма", key: "a", width: 12 },
    { header: "%", key: "pct", width: 6 },
    { header: "К возврату", key: "total", width: 14 },
    { header: "Валюта", key: "cur", width: 8 },
    { header: "Срок", key: "due", width: 12 },
    { header: "Дата выдачи", key: "issued", width: 12 },
    { header: "Дата возврата", key: "returned", width: 12 },
    { header: "Статус", key: "st", width: 10 },
    { header: "Заметка", key: "note", width: 26 },
  ]);
  for (const x of debts)
    d.addRow({
      who: x.person,
      dir: x.direction === "i_owe" ? "Я должна" : "Мне должны",
      a: x.amount,
      pct: x.interest_pct ?? "",
      total: debtTotal(x.amount, x.interest_pct),
      cur: x.currency,
      due: x.due_date ?? "",
      issued: x.issued_on ?? "",
      returned: x.returned_on ?? "",
      st: x.is_settled ? "закрыт" : "открыт",
      note: x.note ?? "",
    });

  // Mishka
  if (kid.length) {
    const k = wb.addWorksheet("Капитал Мишки");
    head(k, [
      { header: "Дата", key: "date", width: 12 },
      { header: "Тип записи", key: "kind", width: 20 },
      { header: "Категория покупки", key: "category", width: 20 },
      { header: "Сумма", key: "a", width: 12 },
      { header: "Валюта", key: "cur", width: 8 },
      { header: "Переведено в $", key: "usd", width: 14 },
      { header: "Дата обмена", key: "on", width: 12 },
      { header: "Заметка", key: "note", width: 28 },
    ]);
    for (const x of kid) k.addRow({ date: x.occurred_on, kind: x.transfer_holding_id ? "Перевод на мой счёт" : x.loan_id ? (x.amount < 0 ? "Выдача займа" : "Возврат займа") : x.amount < 0 ? "Покупка" : "Пополнение", category: x.category ?? "", a: x.amount, cur: x.currency, usd: x.usd_amount ?? "", on: x.converted_on ?? "", note: x.note ?? "" });
  }

  if (kidLoans.length) {
    const loans = wb.addWorksheet("Займы Мишки");
    head(loans, [
      { header: "Кому выдано", key: "person", width: 24 },
      { header: "Сумма", key: "amount", width: 14 },
      { header: "Валюта", key: "currency", width: 8 },
      { header: "Дата выдачи", key: "issued_on", width: 14 },
      { header: "Вернуть до", key: "due_date", width: 14 },
      { header: "Дата возврата", key: "returned_on", width: 14 },
      { header: "Заметка", key: "note", width: 28 },
    ]);
    for (const loan of kidLoans) loans.addRow(loan);
  }

  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Банк — отчёт ${period.label}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
