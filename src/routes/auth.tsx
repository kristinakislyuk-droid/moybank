import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";

import { BrandMark } from "@/components/budget/BrandMark";
import { GoogleIcon } from "@/components/budget/GoogleIcon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";

type Mode = "signin" | "signup" | "forgot";

function safeRedirect(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  try {
    const url = new URL(value, "http://x");
    if (!value.startsWith("/") && !value.startsWith("http")) return undefined;
    return url.pathname + url.search;
  } catch {
    return undefined;
  }
}

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { redirect?: string | undefined } => ({ redirect: safeRedirect(s["redirect"]) }),
  head: () => ({
    meta: [
      { title: "Вход — Банк" },
      { name: "description", content: "Войдите, чтобы вести учёт своих доходов и расходов." },
      { property: "og:title", content: "Вход — Банк" },
      { property: "og:description", content: "Войдите, чтобы вести учёт своих доходов и расходов." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { redirect } = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const goNext = () => {
    const to = redirect && redirect.startsWith("/") && !redirect.startsWith("/auth") ? redirect : "/dashboard";
    void navigate({ to, replace: true });
  };

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) goNext();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email) {
      toast.error("Введите email");
      return;
    }
    setBusy(true);
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setSentTo(email);
        return;
      }
      if (password.length < 6) {
        toast.error("Пароль должен быть не короче 6 символов");
        return;
      }
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/dashboard` },
        });
        if (error) throw error;
        if (data.session) goNext();
        else setSentTo(email);
        return;
      }
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      goNext();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("Invalid login")) toast.error("Неверный email или пароль");
      else if (msg.includes("already registered")) toast.error("Такой email уже зарегистрирован");
      else if (msg.includes("Email not confirmed")) toast.error("Подтвердите email по ссылке из письма");
      else if (msg.toLowerCase().includes("signup") || msg.toLowerCase().includes("not allowed")) toast.error("Регистрация закрыта");
      else toast.error("Не получилось. Попробуйте ещё раз");
    } finally {
      setBusy(false);
    }
  }

  async function social(provider: "google" | "lovable") {
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: `${window.location.origin}/auth`,
    });
    if (result.error) {
      const m = result.error.message.toLowerCase();
      toast.error(m.includes("signup") || m.includes("not allowed") ? "Вход только для владельца — регистрация закрыта" : "Не удалось войти. Попробуйте ещё раз");
      return;
    }
    if (result.redirected) return;
    goNext();
  }

  const title =
    mode === "signin" ? "С возвращением" : mode === "signup" ? "Новый аккаунт" : "Сброс пароля";

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col px-5 pb-10 pt-6">
      <BrandMark />

      <div className="mt-12 animate-rise">
        <h1 className="font-display text-3xl font-semibold leading-tight">{title}</h1>
        <p className="mt-2 text-muted-foreground">
          {mode === "forgot"
            ? "Пришлём ссылку для нового пароля на вашу почту."
            : "Ваш личный банк. Войти можете только вы."}
        </p>
      </div>

      {sentTo ? (
        <div className="mt-8 rounded-2xl border bg-card p-5 shadow-card animate-rise">
          <p className="font-semibold">Проверьте почту</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Мы отправили письмо на <span className="font-medium text-foreground">{sentTo}</span>.
            Перейдите по ссылке из письма, чтобы продолжить.
          </p>
          <Button variant="link" className="mt-2 px-0" onClick={() => { setSentTo(null); setMode("signin"); }}>
            Вернуться ко входу
          </Button>
        </div>
      ) : (
        <>
          {mode !== "forgot" && (
            <div className="mt-8 grid gap-3 animate-rise">
              <Button variant="google" size="lg" type="button" onClick={() => social("google")}>
                <GoogleIcon />
                Продолжить с Google
              </Button>
              <Button variant="outline" size="lg" type="button" onClick={() => social("lovable")}>
                <LovableMark className="!size-[18px]" />
                Продолжить с Lovable
              </Button>
              <div className="my-2 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" />
                или по email
                <span className="h-px flex-1 bg-border" />
              </div>
            </div>
          )}

          <form onSubmit={onSubmit} className="grid gap-4 animate-rise" noValidate>
            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                className="h-12 rounded-xl bg-card"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
            {mode !== "forgot" && (
              <div className="grid gap-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Пароль</Label>
                  {mode === "signin" && (
                    <button type="button" className="text-xs text-muted-foreground underline-offset-4 hover:underline" onClick={() => setMode("forgot")}>
                      Забыли пароль?
                    </button>
                  )}
                </div>
                <Input
                  id="password"
                  type="password"
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  className="h-12 rounded-xl bg-card"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Не короче 6 символов"
                />
              </div>
            )}
            <Button size="lg" type="submit" disabled={busy} className="mt-2">
              {busy ? "Секунду…" : mode === "signin" ? "Войти" : mode === "signup" ? "Создать аккаунт" : "Отправить ссылку"}
            </Button>
          </form>

          {mode === "forgot" && (
            <p className="mt-6 text-center text-sm text-muted-foreground">
              <button type="button" className="font-semibold text-foreground underline-offset-4 hover:underline" onClick={() => setMode("signin")}>
                Вернуться ко входу
              </button>
            </p>
          )}
          <p className="mt-6 text-center text-xs text-muted-foreground">Это личный банк — регистрация новых аккаунтов закрыта.</p>
        </>
      )}
    </main>
  );
}
