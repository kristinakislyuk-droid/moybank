import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { Settings } from "lucide-react";

import { AppNav } from "@/components/budget/AppNav";
import { BrandMark } from "@/components/budget/BrandMark";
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
  return (
    <div className="mx-auto min-h-screen w-full max-w-xl px-4 pb-44 pt-5">
      <header className="flex items-center justify-between">
        <BrandMark to="/dashboard" />
        <Link
          to="/settings"
          aria-label="Настройки"
          className="grid size-10 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary data-[status=active]:bg-secondary data-[status=active]:text-foreground"
        >
          <Settings className="size-5" />
        </Link>
      </header>
      <Outlet />
      <AppNav />
    </div>
  );
}
