import { Link } from "@tanstack/react-router";

export function BrandMark({ to = "/" }: { to?: "/" | "/dashboard" }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2">
      <span className="grid size-8 place-items-center rounded-xl bg-primary font-display text-sm font-bold text-accent">
        Б
      </span>
      <span className="font-display text-lg font-semibold">Бюджет</span>
    </Link>
  );
}
