import { useCallback, useEffect, useMemo, useState } from "react";
import { Maximize2 } from "lucide-react";
import { growthPoints, tierFor, treeSpots } from "@/lib/grove-tiers";
import { loadWeedsPulled, subscribeDeviceChanges } from "@/lib/grove-storage";
import type { TodayStep, TreeSummary } from "@/lib/grove-tree-summary";
import { TreeExplorer } from "@/components/grove/tree-explorer";

/** Solved weeds on this device, kept fresh after every save. */
export function useWeedsPulled(playerId: string | undefined) {
  const [n, setN] = useState(0);
  const load = useCallback(async () => { if (playerId) setN((await loadWeedsPulled(playerId)).filter((w) => w.solved).length); }, [playerId]);
  useEffect(() => { void load(); return subscribeDeviceChanges(() => { void load(); }); }, [load]);
  return n;
}

/**
 * The player's tree on Grow: the picture for their tier, with a line about the next tier.
 * Tapping it opens the full-screen explorer.
 */
export function TierTree({ tree, plan, playerId, open, onOpen, onClose }: {
  tree: TreeSummary; plan: TodayStep[]; playerId: string | undefined;
  open: boolean; onOpen: () => void; onClose: () => void;
}) {
  const pulled = useWeedsPulled(playerId);
  const points = growthPoints(tree, pulled);
  const { tier, next, toNext } = tierFor(points);
  const spots = useMemo(() => treeSpots(tree, tier, plan as never), [tree, tier, plan]);
  const lit = spots.filter((s) => s.at).length;
  const header = `${tier.name} · ${next ? `${toNext} growth ${toNext === 1 ? "point" : "points"} to ${next.name}` : "fully grown"}`;
  return <>
    <button className="relative block w-full overflow-hidden rounded-lg bg-[#0B141C] text-left" onClick={onOpen} aria-label="Open your tree">
      <img src={tier.src} alt={`Your tree: ${tier.name}`} width={tier.w} height={tier.h} className="block max-h-[60svh] w-full object-contain" />
      <span className="absolute right-3 top-3 grid size-10 place-items-center rounded-full bg-black/40 text-foreground"><Maximize2 className="size-4" aria-hidden="true" /></span>
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-4 pb-3 pt-8">
        <span className="block font-medium">{tier.name}</span>
        <span className="block text-xs text-muted-foreground">{lit} {lit === 1 ? "spot" : "spots"} to tend · tap to explore</span>
      </span>
    </button>
    <div className="mt-2">
      <div className="h-1.5 overflow-hidden rounded-full bg-card" role="progressbar" aria-valuemin={0} aria-valuemax={next ? next.at - tier.at : 1} aria-valuenow={next ? points - tier.at : 1} aria-label="Growth to the next tree">
        <div className="h-full rounded-full bg-moss" style={{ width: `${next ? Math.round(((points - tier.at) / (next.at - tier.at)) * 100) : 100}%` }} />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{next ? `${toNext} more to grow into a ${next.name.toLowerCase()}. Grow a line or pull a weed for 1 point.` : "Your tree is fully grown."}</p>
    </div>
    {open && <TreeExplorer tier={tier} spots={spots} header={header} onClose={onClose} />}
  </>;
}
