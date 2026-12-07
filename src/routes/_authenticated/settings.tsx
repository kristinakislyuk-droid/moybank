import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { KeyRound, LogOut, ShieldCheck, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { categoriesQuery, removeRow } from "@/lib/data";
import { PasskeySettings } from "@/components/budget/PasskeySettings";
import { passkeysQuery } from "@/lib/passkeys";

export const Route = createFileRoute("/_authenticated/settings")({
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(categoriesQuery), context.queryClient.ensureQueryData(passkeysQuery)]),
  head: () => ({
    meta: [
      { title: "Настройки — Банк" },
      { name: "description", content: "Пароль, биометрический вход, ключи доступа и настройки личного Банка." },
      { property: "og:title", content: "Настройки — Банк" },
      { property: "og:description", content: "Пароль, биометрический вход, ключи доступа и настройки личного Банка." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: categories } = useSuspenseQuery(categoriesQuery);
  const removeCategory = useMutation({ mutationFn: (id: string) => removeRow("categories", id), onSuccess: async () => { await Promise.all([queryClient.invalidateQueries({ queryKey: ["categories"] }), queryClient.invalidateQueries({ queryKey: ["trash"] })]); toast.success("Категория перемещена в корзину"); }, onError: () => toast.error("Не удалось удалить категорию") });
  const hasPassword = (user.identities ?? []).some((i) => i.provider === "email");
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [needCurrent, setNeedCurrent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      toast.error("Пароль должен быть не короче 8 символов");
      return;
    }
    if (password !== repeat) {
      toast.error("Пароли не совпадают");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser(
      needCurrent && current ? { password, current_password: current } : { password },
    );
    setBusy(false);
    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("current password")) {
        setNeedCurrent(true);
        toast.error("Введите текущий пароль");
      } else if (msg.includes("pwned") || msg.includes("weak") || msg.includes("leaked")) {
        toast.error("Этот пароль слишком простой или уже утекал в сеть — придумайте другой");
      } else if (msg.includes("same")) {
        toast.error("Новый пароль совпадает со старым");
      } else {
        toast.error("Не удалось сохранить пароль");
      }
      return;
    }
    setCurrent("");
    setPassword("");
    setRepeat("");
    toast.success("Пароль сохранён — теперь для входа нужен только он");
  }

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  return (
    <main className="mt-6 grid grid-cols-1 gap-6">
      <h1 className="font-display text-2xl font-semibold">Настройки</h1>
      <Button asChild variant="outline" size="lg"><Link to="/trash"><Trash2 /> Корзина</Link></Button>
      {categories.length > 0 && <section className="grid min-w-0 gap-3"><h2 className="font-semibold">Мои категории</h2><ul className="divide-y rounded-lg border bg-card">{categories.map((category) => <li key={category.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3"><span className="min-w-0">{category.name}</span><Button variant="ghost" size="icon" aria-label={`Удалить категорию ${category.name}`} onClick={() => removeCategory.mutate(category.id)} disabled={removeCategory.isPending}><Trash2 /></Button></li>)}</ul></section>}

      <PasskeySettings />

      <section className="rounded-3xl border bg-card p-5 shadow-card">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-2xl bg-accent text-accent-foreground">
            <KeyRound className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 className="font-semibold">{hasPassword ? "Сменить пароль" : "Установить пароль"}</h2>
            <p className="text-sm text-muted-foreground">Для входа на сайт нужен только этот пароль</p>
          </div>
        </div>

        <form onSubmit={onSubmit} className="mt-5 grid gap-4">
          {needCurrent && (
            <div className="grid gap-2">
              <Label htmlFor="current">Текущий пароль</Label>
              <Input id="current" type="password" autoComplete="current-password" className="h-12 rounded-xl" value={current} onChange={(e) => setCurrent(e.target.value)} />
            </div>
          )}
          <div className="grid gap-2">
            <Label htmlFor="new">Новый пароль</Label>
            <Input id="new" type="password" autoComplete="new-password" className="h-12 rounded-xl" placeholder="Не короче 8 символов" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="repeat">Повторите пароль</Label>
            <Input id="repeat" type="password" autoComplete="new-password" className="h-12 rounded-xl" value={repeat} onChange={(e) => setRepeat(e.target.value)} />
          </div>
          <Button type="submit" size="lg" disabled={busy}>
            {busy ? "Сохраняю…" : "Сохранить пароль"}
          </Button>
        </form>
      </section>

      <section className="flex gap-3 rounded-3xl bg-income-soft p-5 text-sm">
        <ShieldCheck className="size-5 shrink-0 text-income" />
        <p>
          Регистрация новых аккаунтов закрыта — войти в «Банк» можете только вы. Ваши записи никто другой не видит.
        </p>
      </section>

      <Button variant="outline" size="lg" onClick={signOut}>
        <LogOut /> Выйти из аккаунта
      </Button>
    </main>
  );
}
