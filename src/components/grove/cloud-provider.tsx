import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { importGames } from "@/lib/import-games.functions";
import { pullAndMerge, pushOutbox } from "@/lib/grove-cloud-sync";
import { importNewGames } from "@/lib/grove-incremental-import";
import { subscribeDeviceChanges } from "@/lib/grove-storage";
import { SaveTreeDialog } from "./save-tree-dialog";

export type CloudStatus = "signed-out" | "syncing" | "saved" | "waiting" | "conflict";
interface CloudState {
  user: User | null;
  status: CloudStatus;
  message: string | null;
  openSave: (mode?: "save" | "restore") => void;
  signOut: () => Promise<void>;
}
const CloudContext = createContext<CloudState | null>(null);

// Optional cloud saving. Never blocks the app: everything works signed out, from device storage.
export function GroveCloudProvider({ children }: { children: ReactNode }) {
  const fetchGames = useServerFn(importGames);
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<CloudStatus>("signed-out");
  const [message, setMessage] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"save" | "restore" | null>(null);
  const userRef = useRef<User | null>(null);
  const ready = useRef(false); // true once this session's pull/merge finished
  const pushing = useRef(false);
  const again = useRef(false);
  const retry = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const failures = useRef(0);

  const push = useCallback(async () => {
    const current = userRef.current;
    if (!current || !ready.current) return;
    if (pushing.current) { again.current = true; return; }
    pushing.current = true;
    clearTimeout(retry.current);
    try {
      do {
        again.current = false;
        if (typeof navigator !== "undefined" && !navigator.onLine) throw new Error("offline");
        setStatus("syncing");
        await pushOutbox(current.id);
      } while (again.current && userRef.current?.id === current.id);
      failures.current = 0;
      setStatus("saved"); setMessage(null);
    } catch (error) {
      if (error instanceof Error && error.message.includes("different player")) { setStatus("conflict"); return; }
      // Keep the queue on the device and try again later, backing off up to 5 minutes.
      failures.current++;
      setStatus("waiting");
      setMessage("Saved on this device. Will finish saving to the cloud when you're back online.");
      retry.current = setTimeout(() => void push(), Math.min(300_000, 5_000 * 2 ** failures.current));
    } finally { pushing.current = false; }
  }, []);

  const connect = useCallback(async (next: User) => {
    ready.current = false;
    setStatus("syncing"); setMessage(null);
    try {
      const result = await pullAndMerge(next.id);
      if (userRef.current?.id !== next.id) return;
      if (result.kind === "conflict") {
        setStatus("conflict");
        setMessage(`This account already holds the tree for @${result.cloudUsername}. Sign out to keep this device's tree separate.`);
        return;
      }
      ready.current = true;
      void push();
      if (result.restoredNewDevice && result.player) {
        setMessage("Tree restored. Bringing in your newest games...");
        try { await importNewGames(result.player, fetchGames); setMessage(null); }
        catch { setMessage("Tree restored. New games will come in next time."); }
      }
    } catch {
      setStatus("waiting");
      setMessage("Couldn't reach the cloud. Your tree is safe on this device; we'll try again soon.");
      retry.current = setTimeout(() => { if (userRef.current?.id === next.id) void connect(next); }, 30_000);
    }
  }, [fetchGames, push]);

  useEffect(() => {
    // iPhone Safari can clear site data after about a week unused; ask the browser to keep it.
    void navigator.storage?.persist?.().catch(() => undefined);
    const apply = (next: User | null) => {
      const changed = next?.id !== userRef.current?.id;
      userRef.current = next;
      setUser(next);
      if (!changed) return;
      clearTimeout(retry.current);
      if (next) void connect(next);
      else { ready.current = false; setStatus("signed-out"); setMessage(null); }
    };
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "INITIAL_SESSION" || event === "USER_UPDATED") apply(session?.user ?? null);
    });
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stopChanges = subscribeDeviceChanges(() => { clearTimeout(timer); timer = setTimeout(() => void push(), 2000); });
    const online = () => { failures.current = 0; void push(); };
    window.addEventListener("online", online);
    return () => { data.subscription.unsubscribe(); stopChanges(); clearTimeout(timer); clearTimeout(retry.current); window.removeEventListener("online", online); };
  }, [connect, push]);

  const signOut = useCallback(async () => {
    // Device storage is kept, so the tree stays here after signing out.
    await supabase.auth.signOut();
  }, []);

  return (
    <CloudContext.Provider value={{ user, status, message, openSave: (mode = "save") => setDialog(mode), signOut }}>
      {children}
      <SaveTreeDialog mode={dialog} onClose={() => setDialog(null)} />
    </CloudContext.Provider>
  );
}

export function useGroveCloud(): CloudState {
  const state = useContext(CloudContext);
  if (!state) throw new Error("GroveCloudProvider is missing.");
  return state;
}
