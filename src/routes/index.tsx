import { createFileRoute } from "@tanstack/react-router";
import { useGroveDevice } from "@/components/grove/device-provider";
import { Button } from "@/components/ui/button";
import { TierTree } from "@/components/grove/tier-tree";
import { AnalysisPill } from "@/components/grove/analysis-pill";
import { grovePageHead } from "@/lib/grove-page-head";

// The home route's share card uses Grove's own share image (public/og-image.jpg).
export const Route = createFileRoute("/")({
  head: () => grovePageHead("Grow", "Imports your Chess.com games, finds your mistakes and turns them into drills. Free, no account, open source.", "Grove · A free chess trainer that grows with your games"),
  component: Index,
});

/** Grow is the tree: the whole screen above the tabs. Level and stats live on Me. */
function Index() {
  const { player, skipped, tree, plan, treeError, refresh } = useGroveDevice();
  if (treeError) return <div className="space-y-3 py-5"><p role="alert" className="break-words text-sm text-rust">Couldn't build your tree: {treeError}</p><Button variant="secondary" className="min-h-11" onClick={() => void refresh()}>Try again</Button></div>;
  if (!tree) return <p role="status" className="py-8 text-sm text-muted-foreground">Gathering your growth...</p>;
  return <TierTree tree={tree} plan={plan} playerId={player?.player_id} top={<div className="mx-auto w-full max-w-xl px-5">
    <AnalysisPill />
    {skipped > 0 && <p role="status" className="mt-1 text-xs text-dry-leaf">{skipped} variant {skipped === 1 ? "game was" : "games were"} skipped.</p>}
  </div>} />;
}
