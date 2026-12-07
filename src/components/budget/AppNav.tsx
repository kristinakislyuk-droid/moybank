import { Link } from "@tanstack/react-router";
import { Baby, HandCoins, LayoutGrid, Package, PiggyBank, Sparkles } from "lucide-react";

const TABS = [
  { to: "/dashboard", label: "Обзор", icon: LayoutGrid },
  { to: "/savings", label: "Накопления", icon: PiggyBank },
  { to: "/wishes", label: "Желания", icon: Sparkles },
  { to: "/debts", label: "Долги", icon: HandCoins },
  { to: "/kid", label: "Мишка", icon: Baby },
  { to: "/china", label: "Китай", icon: Package },
] as const;

export function AppNav() {
  return (
    <nav
      aria-label="Разделы"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
    >
      <ul className="mx-auto grid h-16 max-w-xl grid-cols-6">
        {TABS.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <Link
              to={to}
              className="flex h-full min-w-0 flex-col items-center justify-center gap-1 text-[9px] font-semibold text-muted-foreground transition-colors data-[status=active]:text-foreground sm:text-[11px]"
              activeProps={{ "aria-current": "page" }}
            >
              {({ isActive }) => (
                <>
                  <span
                    className={
                      "grid h-7 w-11 place-items-center rounded-full transition-colors " +
                      (isActive ? "bg-accent text-accent-foreground" : "")
                    }
                  >
                    <Icon className="size-[18px]" />
                  </span>
                  {label}
                </>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Floating add button that sits above the bottom menu. */
export function FabSlot({ children }: { children: React.ReactNode }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom)+0.75rem)] z-30 flex justify-center [&>*]:pointer-events-auto">
      {children}
    </div>
  );
}
