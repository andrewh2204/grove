import { Link, useRouterState } from "@tanstack/react-router";
import { Sprout, Leaf, Swords, UserRound } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useGroveDevice } from "./device-provider";
import { Onboarding } from "./onboarding";
import { SproutingSeed } from "./sprouting-seed";
import { AnalysisPill } from "./analysis-pill";

const tabs = [
  { to: "/", label: "Grow", icon: Sprout },
  { to: "/train", label: "Train", icon: Leaf },
  { to: "/games", label: "Games", icon: Swords },
  { to: "/me", label: "Me", icon: UserRound },
] as const;

// One shared shell keeps navigation stable across the four pages.
/** Offline support only on the real site: never inside Lovable's editor preview, where it would serve old builds. */
function useOfflineSupport() {
  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    const preview = window.self !== window.top || /lovableproject\.com$|^id-preview--|^preview--/.test(location.hostname);
    if (preview) { void navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => void r.unregister())); return; }
    void navigator.serviceWorker.register("/sw.js").catch(() => { /* offline support is optional */ });
  }, []);
}

export function AppShell({ children }: { children: ReactNode }) {
  useOfflineSupport();
  const { player, status, error, refresh } = useGroveDevice();
  const onboarding = status === "ready" && (!player?.chesscom_username || !player.last_import_at);
  const showNavigation = status === "ready" && !onboarding;
  // Board screens (drills, reviews) hide the reading pill so nothing above the board can appear or vanish and shift it.
  const search = useRouterState({ select: (r) => r.location.search as Record<string, unknown> });
  const onBoard = ["line", "weed", "id"].some((k) => search?.[k] != null);
  return (
    <div className="min-h-svh bg-background text-foreground">
      <div className="grove-content mx-auto max-w-xl px-6 sm:px-9">
        <header className="flex h-24 items-center gap-3">
          <img src="/icon-192.png" alt="" width={44} height={44} className="size-11 rounded-lg" />
          <span className="text-2xl font-medium">Grove<span className="text-primary">.</span></span>
        </header>
        {showNavigation && !onBoard && <AnalysisPill />}
        <main id="main-content">
          {status === "loading" ? <SproutingSeed message="Getting your Grove ready..." /> :
            status === "error" ? <div className="space-y-5 py-12"><p role="alert" className="text-sm text-rust">{error}</p><Button className="min-h-11" onClick={() => void refresh()}>Try again</Button></div> :
              onboarding ? <Onboarding /> : children}
        </main>
      </div>
      {showNavigation && <nav aria-label="Main navigation" className="grove-nav fixed inset-x-0 bottom-0 z-10 border-t border-border bg-card">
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
      </nav>}
    </div>
  );
}