import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { BrandMark } from "@/components/budget/BrandMark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Новый пароль — Бюджет" },
      { name: "description", content: "Задайте новый пароль для входа в Бюджет." },
      { property: "og:title", content: "Новый пароль — Бюджет" },
      { property: "og:description", content: "Задайте новый пароль для входа в Бюджет." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 6) {
      toast.error("Пароль должен быть не короче 6 символов");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error("Ссылка устарела. Запросите сброс пароля ещё раз");
      return;
    }
    toast.success("Пароль обновлён");
    void navigate({ to: "/dashboard", replace: true });
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col px-5 pt-6">
      <BrandMark />
      <h1 className="mt-12 font-display text-3xl font-semibold">Новый пароль</h1>
      <p className="mt-2 text-muted-foreground">Придумайте пароль, которым будете входить дальше.</p>
      <form onSubmit={onSubmit} className="mt-8 grid gap-4">
        <div className="grid gap-2">
          <Label htmlFor="password">Пароль</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            className="h-12 rounded-xl bg-card"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <Button size="lg" type="submit" disabled={busy}>
          {busy ? "Сохраняю…" : "Сохранить пароль"}
        </Button>
      </form>
    </main>
  );
}
