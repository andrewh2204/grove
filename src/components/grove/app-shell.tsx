import { Link } from "@tanstack/react-router";
import { Sprout, Leaf, Swords, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

const tabs = [
  { to: "/", label: "Grow", icon: Sprout },
  { to: "/train", label: "Train", icon: Leaf },
  { to: "/games", label: "Games", icon: Swords },
  { to: "/me", label: "Me", icon: UserRound },
] as const;

// One shared shell keeps navigation stable across the four pages.
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-svh bg-background text-foreground">
      <div className="grove-content mx-auto max-w-xl px-6 sm:px-9">
        <header className="flex h-24 items-center gap-3">
          <img src="/icon-192.png" alt="" width={44} height={44} className="size-11 rounded-lg" />
          <span className="text-2xl font-medium">Grove<span className="text-primary">.</span></span>
        </header>
        <main id="main-content">{children}</main>
      </div>
      <nav aria-label="Main navigation" className="grove-nav fixed inset-x-0 bottom-0 z-10 border-t border-border bg-card">
        <div className="mx-auto grid h-20 max-w-xl grid-cols-4 px-3">
          {tabs.map(({ to, label, icon: Icon }) => (
            <Button key={to} asChild variant="ghost" className="relative h-full min-h-11 min-w-11 flex-col gap-1.5 rounded-none px-2 text-muted-foreground hover:bg-background/40 [&_svg]:size-[22px]">
              <Link to={to} activeOptions={{ exact: true }} activeProps={{ className: "text-primary after:absolute after:bottom-0 after:h-0.5 after:w-6 after:bg-primary" }}>
                <Icon strokeWidth={1.7} aria-hidden="true" />
                <span className="text-[11px] font-medium">{label}</span>
              </Link>
            </Button>
          ))}
        </div>
      </nav>
    </div>
  );
}