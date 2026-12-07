import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, FolderKanban, Pencil, Plus, ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { ProjectEntryForm, ProjectForm } from "@/components/budget/forms/ProjectForms";
import { TotalCard, TotalPill } from "@/components/budget/TotalCard";
import { Button } from "@/components/ui/button";
import { useDisplayCurrency } from "@/hooks/use-display-currency";
import { useEditor } from "@/hooks/use-editor";
import { useRates } from "@/hooks/use-rates";
import { formatMoney, projectSummary, projectRepayment } from "@/lib/finance";
import { projectEntriesQuery, projectsQuery, type Project, type ProjectEntry } from "@/lib/projects";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/projects")({
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(projectsQuery), context.queryClient.ensureQueryData(projectEntriesQuery)]),
  head: () => ({ meta: [
    { title: "Проекты — Банк" }, { name: "description", content: "Вложения с указанием процентов, поступления по проектам, итоговая прибыль или убыток." },
    { property: "og:title", content: "Проекты — Банк" }, { property: "og:description", content: "Вложения с указанием процентов, поступления по проектам, итоговая прибыль или убыток." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: ProjectsPage,
});

function ProjectsPage() {
  const { data: projects } = useSuspenseQuery(projectsQuery);
  const { data: entries } = useSuspenseQuery(projectEntriesQuery);
  const { rates, note } = useRates();
  const [currency, chooseCurrency] = useDisplayCurrency();
  const editor = useEditor<Project>();
  const entryEditor = useEditor<ProjectEntry>();
  const [selected, setSelected] = useState<string | null>(null);
  const project = projects.find((p) => p.id === selected) ?? null;
  const totals = rates ? projectSummary(entries, currency, rates) : null;
  const repayment = rates ? projectRepayment(entries, currency, rates) : null;
  return <main className="mt-5 grid min-w-0 gap-5">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><h1 className="font-display text-2xl font-semibold">Проекты</h1><Button asChild variant="ghost" size="icon"><Link to="/savings" aria-label="Вернуться в накопления"><ArrowLeft /></Link></Button></div>
    <TotalCard title="Итог по всем проектам" value={totals?.profit ?? null} currency={currency} onCurrency={chooseCurrency} note={note}><div className="grid grid-cols-2 gap-2"><TotalPill label="Всего вложила" value={totals ? formatMoney(totals.invested, currency) : "…"} /><TotalPill label="Всего получила" value={totals ? formatMoney(totals.received, currency) : "…"} /><TotalPill label={totals && totals.profit < 0 ? "В минусе" : "В плюсе"} value={totals ? formatMoney(Math.abs(totals.profit), currency) : "…"} /></div></TotalCard>
    <Button onClick={editor.openNew}><Plus /> Новый проект</Button>
    <dl className="grid gap-2 border-y py-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><dt>Всего должны вернуть с процентами</dt><dd className="font-semibold">{repayment ? formatMoney(repayment.total, currency) : "…"}</dd></div><div className="flex flex-wrap justify-between gap-2"><dt>Осталось вернуть</dt><dd className="font-semibold">{repayment ? formatMoney(repayment.remaining, currency) : "…"}</dd></div></dl>
    {projects.length === 0 ? <div className="grid justify-items-center gap-3 py-8 text-muted-foreground"><FolderKanban className="size-8" /><p>Проектов пока нет</p></div> : <ul className="grid gap-3">{projects.map((item) => {
      const summary = rates ? projectSummary(entries.filter((entry) => entry.project_id === item.id), currency, rates) : null;
      const due = rates ? projectRepayment(entries.filter((entry) => entry.project_id === item.id), currency, rates) : null;
      return <li key={item.id} className="grid min-w-0 gap-3 rounded-lg border bg-card p-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3"><div className="min-w-0"><h2 className="font-semibold">{item.name}</h2>{item.note && <p className="text-sm text-muted-foreground">{item.note}</p>}</div><Button variant="ghost" size="icon" aria-label={`Изменить проект ${item.name}`} onClick={() => editor.openEdit(item)}><Pencil /></Button></div>
        <dl className="grid gap-1 text-sm"><div className="flex flex-wrap justify-between gap-2"><dt>Вложила</dt><dd>{summary ? formatMoney(summary.invested, currency) : "…"}</dd></div><div className="flex flex-wrap justify-between gap-2"><dt>Получила</dt><dd>{summary ? formatMoney(summary.received, currency) : "…"}</dd></div><div className={cn("flex flex-wrap justify-between gap-2 font-semibold", summary && summary.profit < 0 ? "text-expense" : "text-income")}><dt>{summary && summary.profit < 0 ? "В минусе" : "В плюсе"}</dt><dd>{summary ? formatMoney(Math.abs(summary.profit), currency) : "…"}</dd></div></dl>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2"><Button variant="outline" onClick={() => { setSelected(item.id); entryEditor.openNew(); }}><Plus /> Записать сумму</Button><Button variant="secondary" onClick={() => setSelected(item.id)}>История</Button></div>
        <dl className="grid gap-1 border-t pt-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><dt>Всего должны вернуть с процентами</dt><dd className="font-semibold">{due ? formatMoney(due.total, currency) : "…"}</dd></div><div className="flex flex-wrap justify-between gap-2"><dt>Осталось вернуть</dt><dd className="font-semibold">{due ? formatMoney(due.remaining, currency) : "…"}</dd></div></dl>
      </li>;
    })}</ul>}
    {project && <section className="grid min-w-0 gap-3"><h2 className="font-semibold">История · {project.name}</h2>{entries.filter((entry) => entry.project_id === project.id).length === 0 ? <p className="text-muted-foreground">Записей пока нет</p> : <ul className="divide-y border-y">{entries.filter((entry) => entry.project_id === project.id).map((entry) => <li key={entry.id}><Button variant="ghost" className="grid h-auto w-full grid-cols-[auto_minmax(0,1fr)] justify-start gap-3 rounded-none px-1 py-3 text-left" onClick={() => entryEditor.openEdit(entry)}>{entry.kind === "investment" ? <ArrowUpRight className="text-expense" /> : <ArrowDownLeft className="text-income" />}<span className="grid min-w-0 gap-1"><span className={entry.kind === "investment" ? "text-expense" : "text-income"}>{entry.kind === "investment" ? "Вложила" : "Получила"} · {formatMoney(entry.amount, entry.currency)}</span><span className="text-xs text-muted-foreground">{entry.kind === "investment" && entry.interest_pct != null ? `Под ${new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 8 }).format(entry.interest_pct)}% · ` : ""}{new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium" }).format(new Date(`${entry.occurred_on}T12:00:00`))}{entry.note ? ` · ${entry.note}` : ""}</span></span></Button></li>)}</ul>}</section>}
    <ProjectForm open={editor.open} onOpenChange={editor.setOpen} editing={editor.editing} />
    <ProjectEntryForm project={project} editing={entryEditor.editing} open={entryEditor.open} onOpenChange={entryEditor.setOpen} defaultCurrency={currency} />
  </main>;
}