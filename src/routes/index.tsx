import { createFileRoute } from "@tanstack/react-router";
import { useGroveDevice } from "@/components/grove/device-provider";
import { GrowthSummary } from "@/components/grove/tree-summary";
import { KeepTreeSafeCard } from "@/components/grove/keep-tree-safe-card";
import { Button } from "@/components/ui/button";
import { grovePageHead } from "@/lib/grove-page-head";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => grovePageHead("Grow", "Your personal chess growth in Grove, a free chess training app."),
  component: Index,
});

function Index() {
  const { games, player, skipped, tree, plan, treeError, refresh } = useGroveDevice();
  return (
    <section className="flex min-h-[calc(100svh-208px)] flex-col">
      <div className="border-b border-border pb-7 pt-5">
        <h1 className="text-[32px] font-medium leading-tight">Grow</h1>
        <p className="mt-2 break-words text-sm text-muted-foreground">Taking root, @{player?.chesscom_username}.</p>
        <p className="mt-4 text-xs text-muted-foreground" aria-label={`${games} games imported`}>{games.toLocaleString()} {games === 1 ? "game" : "games"} imported · saved on this device</p>
      </div>
      {skipped > 0 && <p role="status" className="mt-5 text-sm leading-relaxed text-dry-leaf">{skipped} {skipped === 1 ? "variant game was" : "variant games were"} skipped. Only standard chess games could be read.</p>}
      {treeError && <div className="space-y-3 py-5"><p role="alert" className="break-words text-sm text-rust">Couldn't build your growth summary: {treeError}</p><Button variant="secondary" className="min-h-11" onClick={() => void refresh()}>Try again</Button></div>}
      {tree && <KeepTreeSafeCard />}
      {tree ? <GrowthSummary tree={tree} plan={plan} /> : !treeError && <p role="status" className="py-8 text-sm text-muted-foreground">Gathering your growth...</p>}
    </section>
  );
}
