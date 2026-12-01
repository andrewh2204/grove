import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { loadGames, loadLeaves, loadPlayer, saveStartSnapshotIfMissing, subscribeDeviceChanges, type PlayerRecord } from "@/lib/grove-storage";
import { initialAnalysisProgress, type AnalysisProgress } from "@/lib/grove-analysis-queue";
import { startBackgroundAnalysis, subscribeAnalysis } from "@/lib/grove-background";
import { deriveTree, type FruitDetail, type TreeSummary, type TodayStep } from "@/lib/grove-tree-summary";
import { useServerFn } from "@tanstack/react-start";
import { importGames } from "@/lib/import-games.functions";
import { dueForSync, importNewGames } from "@/lib/grove-incremental-import";

export interface SyncState { running: "new" | "full" | null; added: number | null; error: string | null; checkedAt: number | null }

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
  sync: SyncState;
  /** Pull games from Chess.com: new ones since the last import, or every month when `full`. */
  syncGames: (full?: boolean) => Promise<void>;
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
  // New games: checked when Grove opens or comes back to the screen, at most every 30 minutes,
  // and whenever the player asks. Never two pulls at once.
  const fetchGames = useServerFn(importGames);
  const [sync, setSync] = useState<SyncState>({ running: null, added: null, error: null, checkedAt: null });
  const syncing = useRef(false);
  const syncGames = useCallback(async (full = false) => {
    if (syncing.current) return;
    const player = await loadPlayer();
    if (!player?.chesscom_username || !player.last_import_at) return;
    syncing.current = true;
    setSync((s) => ({ ...s, running: full ? "full" : "new", error: null }));
    try {
      const added = await importNewGames(player, fetchGames, { full });
      setSync({ running: null, added, error: null, checkedAt: Date.now() });
    } catch (error) {
      setSync((s) => ({ ...s, running: null, error: error instanceof Error ? error.message : "Couldn't reach Chess.com. Try again in a minute." }));
    } finally { syncing.current = false; }
  }, [fetchGames]);
  useEffect(() => {
    if (state.status !== "ready" || !dueForSync(state.player)) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    void syncGames();
  }, [state.status, state.player, syncGames]);
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      void loadPlayer().then((p) => { if (dueForSync(p)) void syncGames(); });
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [syncGames]);
  const retryAnalysis = () => {
    if (playerId && username) void startBackgroundAnalysis(playerId, username);
  };
  return <DeviceContext.Provider value={{ ...state, ...derived, analysis, retryAnalysis, refresh, sync, syncGames }}>{children}</DeviceContext.Provider>;
}

export function useGroveDevice(): DeviceState {
  const state = useContext(DeviceContext);
  if (!state) throw new Error("GroveDeviceProvider is missing.");
  return state;
}