import type { FormEvent, ReactNode } from "react";
import { Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
  onSubmit: () => void;
  saving?: boolean | undefined;
  submitLabel?: string | undefined;
  submitDisabled?: boolean | undefined;
  onDelete?: (() => void) | undefined;
  deleting?: boolean | undefined;
}

export function FormDrawer({
  open,
  onOpenChange,
  title,
  children,
  onSubmit,
  saving,
  submitLabel = "Сохранить",
  submitDisabled,
  onDelete,
  deleting,
}: Props) {
  function handle(e: FormEvent) {
    e.preventDefault();
    onSubmit();
  }
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="mx-auto max-h-[94vh] w-full max-w-lg rounded-t-3xl border-0 bg-background">
        <DrawerHeader className="pb-2 text-left">
          <DrawerTitle className="font-display text-xl">{title}</DrawerTitle>
          <DrawerDescription className="sr-only">{title}</DrawerDescription>
        </DrawerHeader>
        <form onSubmit={handle} className="grid w-full min-w-0 grid-cols-1 gap-5 overflow-y-auto px-4 pb-6">
          {children}
          <div className="flex gap-2 pt-1">
            {onDelete && (
              <Button
                type="button"
                variant="outline"
                size="lg"
                aria-label="Удалить"
                className="px-4 text-destructive"
                disabled={deleting}
                onClick={onDelete}
              >
                <Trash2 />
              </Button>
            )}
            <Button type="submit" size="lg" className="flex-1" disabled={saving || submitDisabled}>
              {saving ? "Сохраняю…" : submitLabel}
            </Button>
          </div>
        </form>
      </DrawerContent>
    </Drawer>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; activeClass?: string }[];
}) {
  return (
    <div className="grid gap-1 rounded-full bg-secondary p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={
            "h-10 min-w-0 whitespace-normal [overflow-wrap:anywhere] rounded-full px-2 text-sm font-semibold transition-colors " +
            (value === o.value ? (o.activeClass ?? "bg-primary text-primary-foreground") : "text-muted-foreground")
          }
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
