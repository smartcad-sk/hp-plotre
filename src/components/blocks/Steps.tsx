import { cn } from "@/lib/cn";

/** Numbered sequence: vertical timeline on phones, a 1→n row with a connecting line from lg up. */
export function Steps({ items, dark }: { items: string[]; dark: boolean }) {
  return (
    <ol
      className={cn(
        "relative grid gap-4 pt-2 font-medium lg:gap-2 lg:text-center",
        "lg:grid-cols-(--steps)",
        dark ? "text-white" : "text-ink",
      )}
      style={{ "--steps": `repeat(${items.length}, minmax(0, 1fr))` } as React.CSSProperties}
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute top-6 bottom-4 left-5 w-0.5 lg:top-7 lg:right-[calc(50%/var(--n))] lg:bottom-auto lg:left-[calc(50%/var(--n))] lg:h-0.5 lg:w-auto",
          dark ? "bg-white/50" : "bg-brand-200",
        )}
        style={{ "--n": items.length } as React.CSSProperties}
      />
      {items.map((item, i) => (
        <li key={item} className="relative flex items-center gap-3 lg:flex-col lg:gap-2">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-400 text-lg font-semibold text-brand-950">
            {i + 1}
          </span>
          {item}
        </li>
      ))}
    </ol>
  );
}
