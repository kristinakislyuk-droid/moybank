import type { ReactNode } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Section({
  title,
  onAdd,
  addLabel = "Добавить",
  children,
}: {
  title: string;
  onAdd?: (() => void) | undefined;
  addLabel?: string;
  children: ReactNode;
}) {
  return (
    <section className="animate-rise">
      <div className="flex items-center justify-between px-1">
        <h2 className="font-display text-base font-semibold">{title}</h2>
        {onAdd && (
          <Button variant="ghost" size="sm" onClick={onAdd} aria-label={`${addLabel}: ${title}`}>
            <Plus /> {addLabel}
          </Button>
        )}
      </div>
      <div className="mt-2">{children}</div>
    </section>
  );
}

export function EmptyHint({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div className="rounded-3xl border border-dashed bg-card/60 px-5 py-6 text-center text-sm text-muted-foreground">
      {text}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
