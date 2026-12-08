import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { ArrowRightLeft, Settings, Trash2 } from "lucide-react";
import { useState } from "react";

import { AppNav } from "@/components/budget/AppNav";
import { BrandMark } from "@/components/budget/BrandMark";
import { TransferDrawer } from "@/components/budget/TransferDrawer";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

// The session lives in browser storage, so the gate runs only in the browser.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      throw redirect({ to: "/auth", search: { redirect: location.href } });
    }
    return { user: data.user };
  },
  component: AppLayout,
});

function AppLayout() {
  const [transferOpen, setTransferOpen] = useState(false);
  return (
    <div className="mx-auto min-h-screen w-full max-w-xl px-4 pb-44 pt-5">
      <header className="flex items-center justify-between">
        <BrandMark to="/dashboard" />
        <div className="flex items-center gap-1">
          <Button asChild variant="ghost" size="icon" title="Корзина">
            <Link to="/trash" aria-label="Корзина"><Trash2 className="size-5" /></Link>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Перевести деньги"
            title="Перевести деньги"
            onClick={() => setTransferOpen(true)}
            className="grid size-10 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <ArrowRightLeft className="size-5" />
          </Button>
          <Link
            to="/settings"
            aria-label="Настройки"
            className="grid size-10 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary data-[status=active]:bg-secondary data-[status=active]:text-foreground"
          >
            <Settings className="size-5" />
          </Link>
        </div>
      </header>
      <Outlet />
      <AppNav />
      <TransferDrawer open={transferOpen} onOpenChange={setTransferOpen} />
    </div>
  );
}
