import type { LucideIcon } from "lucide-react";

// Intentionally empty until each training feature is built in its own step.
export function EmptyPage({ title, subtitle, empty, icon: Icon }: {
  title: string;
  subtitle: string;
  empty: string;
  icon: LucideIcon;
}) {
  return (
    <section className="flex min-h-[calc(100svh-208px)] flex-col">
      <div className="border-b border-border pb-7 pt-5">
        <h1 className="text-[32px] font-medium leading-tight">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-5 py-20 text-center">
        <Icon className="size-16 text-moss" strokeWidth={1} aria-hidden="true" />
        <p className="text-sm text-muted-foreground">{empty}</p>
      </div>
    </section>
  );
}