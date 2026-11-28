import { createFileRoute } from "@tanstack/react-router";
import { Sprout } from "lucide-react";
import { useGroveDevice } from "@/components/grove/device-provider";
import { grovePageHead } from "@/lib/grove-page-head";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => grovePageHead("Grow", "Your personal chess growth in Grove, a free chess training app."),
  component: Index,
});

function Index() {
  const { games, player, skipped } = useGroveDevice();
  return (
    <section className="flex min-h-[calc(100svh-208px)] flex-col">
      <div className="border-b border-border pb-7 pt-5">
        <h1 className="text-[32px] font-medium leading-tight">Grow</h1>
        <p className="mt-2 break-words text-sm text-muted-foreground">A fresh start for @{player?.chesscom_username}.</p>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
        <Sprout className="mb-6 size-14 text-moss" strokeWidth={1} aria-hidden="true" />
        <p className="text-[64px] font-medium leading-none text-foreground" aria-label={`${games} games imported`}>{games.toLocaleString()}</p>
        <p className="mt-4 text-base">{games === 1 ? "game imported" : "games imported"}</p>
        <p className="mt-3 text-sm text-muted-foreground">{games ? "A little growth begins here." : "No games in your recent archives yet."}</p>
        {skipped > 0 && <p role="status" className="mt-5 max-w-xs text-sm leading-relaxed text-dry-leaf">{skipped} {skipped === 1 ? "variant game was" : "variant games were"} skipped. Only standard chess games could be read.</p>}
        <p className="mt-8 text-xs text-muted-foreground">Saved on this device.</p>
      </div>
    </section>
  );
}
