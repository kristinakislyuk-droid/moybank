import { useEffect, useState } from "react";
import { AmountField } from "@/components/budget/AmountField";
import { FormDrawer, Segmented } from "@/components/budget/FormDrawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { parseAmount, parseProjectInterest, type Currency } from "@/lib/finance";
import { deleteProject, deleteProjectEntry, saveProject, saveProjectEntry, type Project, type ProjectEntry } from "@/lib/projects";
import { amountText, FormError, useFormMutation } from "./mutations";

export function ProjectForm({ open, onOpenChange, editing }: { open: boolean; onOpenChange: (open: boolean) => void; editing: Project | null }) {
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => { if (open) { setName(editing?.name ?? ""); setNote(editing?.note ?? ""); } }, [open, editing]);
  const close = () => onOpenChange(false);
  const save = useFormMutation("projects", async () => { if (!name.trim()) throw new FormError("Введите название проекта"); await saveProject({ name: name.trim(), note: note.trim() || null }, editing?.id); }, "Проект сохранён", close);
  const remove = useFormMutation("projects", async () => { if (editing) await deleteProject(editing.id); }, "Проект перемещён в корзину", close);
  return <FormDrawer open={open} onOpenChange={onOpenChange} title={editing ? "Изменить проект" : "Новый проект"} onSubmit={() => save.mutate()} saving={save.isPending} onDelete={editing ? () => remove.mutate() : undefined} deleting={remove.isPending}>
    <div className="grid min-w-0 gap-2"><Label htmlFor="project-name">Название проекта</Label><Input id="project-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} /></div>
    <div className="grid min-w-0 gap-2"><Label htmlFor="project-note">Заметка</Label><Input id="project-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></div>
  </FormDrawer>;
}

export function ProjectEntryForm({ project, editing, open, onOpenChange, defaultCurrency }: { project: Project | null; editing: ProjectEntry | null; open: boolean; onOpenChange: (open: boolean) => void; defaultCurrency: Currency }) {
  const [kind, setKind] = useState<"investment" | "income">("investment");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<Currency>(defaultCurrency);
  const [interest, setInterest] = useState("");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => { if (!open) return; const now = new Date(); setKind(editing?.kind ?? "investment"); setAmount(amountText(editing?.amount)); setInterest(amountText(editing?.interest_pct)); setCurrency(editing?.currency ?? defaultCurrency); setDate(editing?.occurred_on ?? `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`); setNote(editing?.note ?? ""); }, [open, editing, defaultCurrency]);
  const close = () => onOpenChange(false);
  const save = useFormMutation("projects", async () => { if (!project) throw new FormError("Выберите проект"); const value = parseAmount(amount, currency); if (value == null) throw new FormError("Введите сумму больше нуля"); const percentage = kind === "investment" ? parseProjectInterest(interest) : null; if (kind === "investment" && interest.trim() && percentage == null) throw new FormError("Введите процент не меньше нуля"); if (!date) throw new FormError("Укажите дату"); await saveProjectEntry({ project_id: project.id, kind, amount: value, currency, interest_pct: percentage, occurred_on: date, note: note.trim() || null }, editing?.id); }, "Запись сохранена", close);
  const remove = useFormMutation("projects", async () => { if (editing) await deleteProjectEntry(editing.id); }, "Запись перемещена в корзину", close);
  return <FormDrawer open={open} onOpenChange={onOpenChange} title={project?.name ?? "Запись проекта"} onSubmit={() => save.mutate()} saving={save.isPending} onDelete={editing ? () => remove.mutate() : undefined} deleting={remove.isPending}>
    <Segmented value={kind} onChange={setKind} options={[{ value: "investment", label: "Вложила" }, { value: "income", label: "Получила" }]} />
    <AmountField id="project-amount" label="Сумма" value={amount} onChange={setAmount} currency={currency} onCurrency={setCurrency} />
    {kind === "investment" && <div className="grid min-w-0 gap-2"><Label htmlFor="project-interest">Разовый процент вложения, %</Label><Input id="project-interest" inputMode="decimal" value={interest} onChange={(e) => setInterest(e.target.value)} placeholder="Необязательно" /></div>}
    <div className="grid min-w-0 gap-2"><Label htmlFor="project-date">Дата</Label><Input id="project-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
    <div className="grid min-w-0 gap-2"><Label htmlFor="project-entry-note">Комментарий</Label><Input id="project-entry-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></div>
  </FormDrawer>;
}