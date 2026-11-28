import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useGroveDevice } from "@/components/grove/device-provider";
import { GrowthSummary } from "@/components/grove/tree-summary";
import { KeepTreeSafeCard } from "@/components/grove/keep-tree-safe-card";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { TierTree } from "@/components/grove/tier-tree";
import type { TodayStep, TreeSummary } from "@/lib/grove-tree-summary";
import { grovePageHead } from "@/lib/grove-page-head";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => grovePageHead("Grow", "Your personal chess growth in Grove, a free chess training app."),
  // ?tree=1 opens the full-screen tree, so the phone's back button closes it.
  validateSearch: (s: Record<string, unknown>): { tree?: number } => ({ tree: s.tree ? 1 : undefined }),
  component: Index,
});

function Index() {
  const { games, player, skipped, tree, plan, treeError, refresh } = useGroveDevice();
  const { tree: treeOpen } = Route.useSearch();
  const navigate = useNavigate();
  const [details, setDetails] = useState(false);
  return (
    <section className="flex min-h-[calc(100svh-208px)] flex-col">
      <div className="border-b border-border pb-7 pt-5">
        <h1 className="text-[32px] font-medium leading-tight">Grow</h1>
        {tree ? <>
          <p className="mt-3 text-3xl font-medium">Grove level {tree.level ?? "—"}</p>
          <p className="mt-1 text-sm text-muted-foreground">Unlocked up to {tree.rating ?? "—"}</p>
        </> : <p className="mt-2 break-words text-sm text-muted-foreground">Taking root, @{player?.chesscom_username}.</p>}
        <p className="mt-4 text-xs text-muted-foreground" aria-label={`${games} games imported`}>{games.toLocaleString()} {games === 1 ? "game" : "games"} imported · saved on this device</p>
      </div>
      {skipped > 0 && <p role="status" className="mt-5 text-sm leading-relaxed text-dry-leaf">{skipped} {skipped === 1 ? "variant game was" : "variant games were"} skipped. Only standard chess games could be read.</p>}
      {treeError && <div className="space-y-3 py-5"><p role="alert" className="break-words text-sm text-rust">Couldn't build your growth summary: {treeError}</p><Button variant="secondary" className="min-h-11" onClick={() => void refresh()}>Try again</Button></div>}
      {tree && <KeepTreeSafeCard />}
      {tree ? <div className="space-y-5 pt-5">
        <TodayCard tree={tree} step={plan[0]} />
        <TierTree tree={tree} plan={plan} playerId={player?.player_id} open={!!treeOpen}
          onOpen={() => void navigate({ to: "/", search: { tree: 1 } })} onClose={() => void navigate({ to: "/", search: {}, replace: true })} />
        <Button variant="ghost" className="min-h-11 w-full justify-between text-muted-foreground" aria-expanded={details} onClick={() => setDetails((d) => !d)}>
          Details<ChevronDown className={details ? "rotate-180" : ""} aria-hidden="true" />
        </Button>
        {details && <GrowthSummary tree={tree} plan={plan} />}
      </div> : !treeError && <p role="status" className="py-8 text-sm text-muted-foreground">Gathering your growth...</p>}
    </section>
  );
}

/** The one next step from todayPlan, with the screen's only bright green button. Start opens it on Train. */
function TodayCard({ tree, step }: { tree: TreeSummary; step: TodayStep | undefined }) {
  const navigate = useNavigate();
  const s = step as (TodayStep & { lineId?: string; lineIds?: string[]; tag?: string }) | undefined;
  const lineId = s?.lineId ?? s?.lineIds?.[0];
  const go = lineId ? () => void navigate({ to: "/train", search: { line: lineId } })
    : s?.tag ? () => void navigate({ to: "/train", search: { weed: s.tag } }) : null;
  const next = tree.nextUnlock ? ` · ${tree.nextUnlock.pointsAway} points to your next branch` : " · every branch is open";
  return <div>
    <div className="rounded-lg bg-card p-5">
      <p className="text-xs text-muted-foreground">Today</p>
      <p className="mt-1 break-words text-lg font-medium">{s?.title ?? "Your tree is resting"}</p>
      <p className="mt-1 text-sm text-muted-foreground">{s?.subtitle ?? "Play a few games and come back to grow."}</p>
      {go && <Button className="mt-4 min-h-11 w-full" onClick={go}>Start</Button>}
    </div>
    <p className="mt-3 text-center text-xs text-muted-foreground">{tree.rings} {tree.rings === 1 ? "ring" : "rings"}{next}</p>
  </div>;
}
