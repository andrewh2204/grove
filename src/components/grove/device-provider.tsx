import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { countGames, loadPlayer, type PlayerRecord } from "@/lib/grove-storage";

interface DeviceState {
  player: PlayerRecord | null;
  games: number;
  skipped: number;
  status: "loading" | "ready" | "error";
  error: string | null;
  refresh: (skipped?: number) => Promise<void>;
}
const DeviceContext = createContext<DeviceState | null>(null);

// Device reads happen after hydration. No account or authentication is created.
export function GroveDeviceProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Omit<DeviceState, "refresh">>({ player: null, games: 0, skipped: 0, status: "loading", error: null });
  const refresh = useCallback(async (skipped = 0) => {
    try {
      const player = await loadPlayer();
      const games = player ? await countGames(player.player_id) : 0;
      setState({ player, games, skipped, status: "ready", error: null });
    } catch (error) {
      setState({ player: null, games: 0, skipped: 0, status: "error", error: error instanceof Error ? error.message : "Couldn't read this device's storage." });
    }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  return <DeviceContext.Provider value={{ ...state, refresh }}>{children}</DeviceContext.Provider>;
}

export function useGroveDevice(): DeviceState {
  const state = useContext(DeviceContext);
  if (!state) throw new Error("GroveDeviceProvider is missing.");
  return state;
}