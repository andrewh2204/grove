import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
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

/** The Grow page: the player's tree for their tier, explorable, with today's steps first in the strip. */
export function TierTree({ tree, plan, playerId, top }: { tree: TreeSummary; plan: TodayStep[]; playerId: string | undefined; top?: ReactNode }) {
  const pulled = useWeedsPulled(playerId);
  const points = growthPoints(tree, pulled);
  const { tier, next, toNext } = tierFor(points);
  const spots = useMemo(() => treeSpots(tree, tier, plan as never), [tree, tier, plan]);
  const header = next ? `${tier.name} · ${toNext} to ${next.name}` : `${tier.name} · fully grown`;
  const progress = next ? (points - tier.at) / (next.at - tier.at) : 1;
  return <TreeExplorer key={tier.n} tier={tier} spots={spots} header={header} progress={progress} top={top} />;
}
