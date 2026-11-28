import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { loadGames, loadLeaves, loadPlayer, saveStartSnapshotIfMissing, subscribeDeviceChanges, type PlayerRecord } from "@/lib/grove-storage";
import { initialAnalysisProgress, type AnalysisProgress } from "@/lib/grove-analysis-queue";
import { startBackgroundAnalysis, subscribeAnalysis } from "@/lib/grove-background";
import { deriveTree, type FruitDetail, type TreeSummary, type TodayStep } from "@/lib/grove-tree-summary";

interface DeviceState {
  player: PlayerRecord | null;
  games: number;
  skipped: number;
  status: "loading" | "ready" | "error";
  error: string | null;
  tree: TreeSummary | null;
  plan: TodayStep[];
  fruitDetails: Record<string, FruitDetail>;
  treeError: string | null;
  analysis: AnalysisProgress;
  retryAnalysis: () => void;
  refresh: (skipped?: number) => Promise<void>;
}
const DeviceContext = createContext<DeviceState | null>(null);

// Device reads happen after hydration. No account or authentication is created.
export function GroveDeviceProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState({ player: null as PlayerRecord | null, games: 0, skipped: 0, status: "loading" as DeviceState["status"], error: null as string | null });
  const [derived, setDerived] = useState({ tree: null as TreeSummary | null, plan: [] as TodayStep[], fruitDetails: {} as Record<string, FruitDetail>, treeError: null as string | null });
  const [analysis, setAnalysis] = useState(initialAnalysisProgress);
  const revision = useRef(0);
  const refresh = useCallback(async (skipped?: number) => {
    const version = ++revision.current;
    try {
      const player = await loadPlayer();
      const records = player ? await loadGames(player.player_id) : [];
      if (version !== revision.current) return;
      setState((previous) => ({ player, games: records.length, skipped: skipped ?? previous.skipped, status: "ready", error: null }));
      if (!player?.chesscom_username || !player.last_import_at) return;
      try {
        const leaves = await loadLeaves(player.player_id);
        const result = await deriveTree(records, leaves, player.chesscom_username);
        if (version !== revision.current) return;
        setDerived({ tree: result.tree, plan: result.plan, fruitDetails: result.fruitDetails, treeError: null });
        await saveStartSnapshotIfMissing(player.player_id, result.startingSnapshot);
      } catch (error) {
        if (version === revision.current) setDerived((previous) => ({ ...previous, treeError: error instanceof Error ? error.message : "Couldn't read your growth summary." }));
      }
    } catch (error) {
      if (version === revision.current) setState({ player: null, games: 0, skipped: 0, status: "error", error: error instanceof Error ? error.message : "Couldn't read this device's storage." });
    }
  }, []);
  useEffect(() => {
    void refresh();
    return subscribeDeviceChanges(() => { void refresh(); });
  }, [refresh]);
  useEffect(() => subscribeAnalysis(setAnalysis), []);
  const playerId = state.player?.player_id;
  const username = state.player?.chesscom_username;
  const importedAt = state.player?.last_import_at;
  useEffect(() => {
    if (state.status === "ready" && playerId && username && importedAt) void startBackgroundAnalysis(playerId, username);
  }, [state.status, playerId, username, importedAt, state.games]);
  const retryAnalysis = () => {
    if (playerId && username) void startBackgroundAnalysis(playerId, username);
  };
  return <DeviceContext.Provider value={{ ...state, ...derived, analysis, retryAnalysis, refresh }}>{children}</DeviceContext.Provider>;
}

export function useGroveDevice(): DeviceState {
  const state = useContext(DeviceContext);
  if (!state) throw new Error("GroveDeviceProvider is missing.");
  return state;
}