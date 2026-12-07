import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Eye, EyeOff, Fingerprint, LockKeyhole } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { BrandMark } from "@/components/budget/BrandMark";
import { GoogleIcon } from "@/components/budget/GoogleIcon";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { passwordSignIn } from "@/lib/auth.functions";
import { beginPasskeySignIn, finishPasskeySignIn } from "@/lib/passkeys.functions";
import { passkeyError, platformPasskeysAvailable, prepareAuthentication } from "@/lib/passkeys";
import { usePreparedPasskey } from "@/hooks/use-prepared-passkey";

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
      { name: "description", content: "Личный банк. Вход по паролю или ключу доступа с биометрией." },
      { property: "og:title", content: "Вход — Банк" },
      { property: "og:description", content: "Личный банк. Вход по паролю или ключу доступа с биометрией." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { redirect } = Route.useSearch();
  const navigate = useNavigate();
  const signIn = useServerFn(passwordSignIn);
  const beginBiometric = useServerFn(beginPasskeySignIn);
  const finishBiometric = useServerFn(finishPasskeySignIn);
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [biometric, setBiometric] = useState(false);
  const { prepared, error: biometricError, renew } = usePreparedPasskey(beginBiometric, prepareAuthentication, biometric);

  const goNext = () => {
    const to = redirect && redirect.startsWith("/") && !redirect.startsWith("/auth") ? redirect : "/dashboard";
    void navigate({ to, replace: true });
  };

  useEffect(() => {
    if (window.top === window.self) void platformPasskeysAvailable().then(setBiometric);
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) goNext();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function biometricSignIn() {
    if (!prepared) return;
    setBusy(true);
    try {
      const response = await prepared.start();
      const session = await finishBiometric({ data: { challengeId: prepared.challengeId, response } });
      const { error } = await supabase.auth.setSession(session);
      if (error) throw error;
      goNext();
    } catch (error) { toast.error(passkeyError(error)); } finally { setBusy(false); renew(); }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 6) {
      toast.error("Введите пароль");
      return;
    }
    setBusy(true);
    try {
      const r = await signIn({ data: { password } });
      if (!r.ok) {
        toast.error(r.reason === "rate" ? "Слишком много попыток — подождите пару минут" : r.reason === "wrong" ? "Неверный пароль" : "Не получилось. Попробуйте ещё раз");
        return;
      }
      const { error } = await supabase.auth.setSession({ access_token: r.access_token, refresh_token: r.refresh_token });
      if (error) throw error;
      goNext();
    } catch {
      toast.error("Не получилось. Попробуйте ещё раз");
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: `${window.location.origin}/auth` });
    if (result.error) {
      const m = result.error.message.toLowerCase();
      toast.error(m.includes("signup") || m.includes("not allowed") ? "Вход только для владельца" : "Не удалось войти. Попробуйте ещё раз");
      return;
    }
    if (result.redirected) return;
    goNext();
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col px-5 pb-10 pt-6">
      <BrandMark />

      <div className="mt-16 animate-rise">
        <span className="grid size-14 place-items-center rounded-3xl bg-accent text-accent-foreground">
          <LockKeyhole className="size-6" />
        </span>
        <h1 className="mt-5 font-display text-3xl font-semibold leading-tight">Ваш личный банк</h1>
        <p className="mt-2 text-muted-foreground">Введите пароль, чтобы войти.</p>
      </div>

      <form onSubmit={onSubmit} className="mt-8 grid gap-4 animate-rise" noValidate>
        <div className="grid gap-2">
          <Label htmlFor="password">Пароль</Label>
          <div className="flex items-center rounded-xl border bg-card pr-1 focus-within:ring-2 focus-within:ring-ring">
            <input
              id="password"
              type={show ? "text" : "password"}
              autoComplete="current-password"
              autoFocus
              className="h-14 w-full min-w-0 flex-1 bg-transparent px-4 text-lg outline-none"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Button type="button" variant="ghost" size="icon" aria-label={show ? "Скрыть пароль" : "Показать пароль"} onClick={() => setShow((v) => !v)}>
              {show ? <EyeOff /> : <Eye />}
            </Button>
          </div>
        </div>
        <Button size="lg" type="submit" disabled={busy} className="mt-1 h-12">
          {busy ? "Проверяю…" : "Войти"}
        </Button>
      </form>

      {biometric && <Button variant="outline" size="lg" className="mt-3" disabled={busy || !prepared} onClick={() => void biometricSignIn()}><Fingerprint />{!prepared && !biometricError ? "Подготовка биометрии…" : "Войти по биометрии"}</Button>}
      {biometricError && <p className="mt-2 text-sm text-muted-foreground" role="status">{biometricError} <Button variant="link" size="sm" disabled={busy} onClick={renew}>Повторить</Button></p>}

      <div className="mt-auto pt-12 text-center">
        <p className="text-xs text-muted-foreground">Пароль ещё не задан или забыт?</p>
        <Button variant="ghost" size="sm" className="mt-1" onClick={() => void google()}>
          <GoogleIcon /> Войти через Google
        </Button>
        <p className="mt-1 text-[11px] text-muted-foreground">После входа задайте пароль в настройках.</p>
      </div>
    </main>
  );
}
