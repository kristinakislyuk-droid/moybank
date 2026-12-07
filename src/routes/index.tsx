import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, Coins, PieChart, ShieldCheck } from "lucide-react";

import { BrandMark } from "@/components/budget/BrandMark";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Банк — учёт личных финансов" },
      {
        name: "description",
        content: "Записывайте доходы и расходы в BYN, рублях, долларах и евро и видьте остаток месяца.",
      },
      { property: "og:title", content: "Банк — учёт личных финансов" },
      {
        property: "og:description",
        content: "Доходы, расходы и остаток в нескольких валютах — по курсу Нацбанка.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
  }, []);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-5 pb-12 pt-6">
      <header className="flex items-center justify-between">
        <BrandMark />
        <Button asChild variant="ghost" size="sm">
          <Link to={signedIn ? "/dashboard" : "/auth"}>{signedIn ? "Открыть" : "Войти"}</Link>
        </Button>
      </header>

      <section className="mt-12 grid items-center gap-12 md:mt-20 md:grid-cols-2">
        <div className="animate-rise">
          <h1 className="min-w-0 whitespace-normal font-display text-3xl font-semibold leading-tight sm:text-4xl md:text-6xl">
            Деньги под контролем.
            <span className="mt-2 block text-muted-foreground">Без таблиц.</span>
          </h1>
          <p className="mt-5 max-w-md text-lg text-muted-foreground">
            Доходы, копилки, акции, желания и долги — в любой валюте. «Банк» сведёт всё в одну
            сумму по курсу.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild variant="hero" size="lg">
              <Link to={signedIn ? "/dashboard" : "/auth"}>
                {signedIn ? "Открыть мой банк" : "Войти"}
                <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>

        <PreviewCard />
      </section>

      <section className="mt-16 grid gap-3 sm:grid-cols-3">
        {[
          { icon: Coins, title: "5 валют", text: "BYN, ₽, $, € и биткоин в одном месте" },
          { icon: PieChart, title: "Накопления", text: "Копилки, сбережения и акции Мосбиржи" },
          { icon: ShieldCheck, title: "Только для вас", text: "Вход по вашему паролю" },
        ].map(({ icon: Icon, title, text }) => (
          <div key={title} className="rounded-2xl border bg-card p-5 shadow-card">
            <Icon className="size-5 text-income" />
            <p className="mt-3 font-semibold">{title}</p>
            <p className="text-sm text-muted-foreground">{text}</p>
          </div>
        ))}
      </section>
    </main>
  );
}

function PreviewCard() {
  return (
    <div className="relative animate-rise [animation-delay:120ms]">
      <div className="rounded-3xl bg-ink-gradient p-6 text-ink-foreground shadow-float">
        <p className="text-sm text-ink-muted">Остаток за ноябрь</p>
        <p className="mt-1 font-display text-4xl font-semibold">1 284,60 Br</p>
        <div className="mt-6 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-2xl bg-ink-foreground/10 p-3">
            <p className="text-ink-muted">Доходы</p>
            <p className="mt-0.5 font-semibold">+2 950,00 Br</p>
          </div>
          <div className="rounded-2xl bg-ink-foreground/10 p-3">
            <p className="text-ink-muted">Расходы</p>
            <p className="mt-0.5 font-semibold">−1 665,40 Br</p>
          </div>
        </div>
      </div>
      <div className="-mt-6 ml-6 mr-2 rounded-2xl border bg-card p-4 shadow-card">
        {[
          ["Продукты", "−412,30 Br", 70],
          ["Кафе", "−38,00 $", 40],
          ["Транспорт", "−96,00 Br", 22],
        ].map(([name, sum, w]) => (
          <div key={name as string} className="py-1.5">
            <div className="flex justify-between text-sm">
              <span>{name}</span>
              <span className="font-semibold text-expense">{sum}</span>
            </div>
            <div className="mt-1.5 h-1.5 rounded-full bg-muted">
              <div className="h-full rounded-full bg-expense" style={{ width: `${w}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
