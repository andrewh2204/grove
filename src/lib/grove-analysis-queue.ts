import type { GameRecord } from "./grove-storage";

export interface AnalysisProgress {
  status: "idle" | "waiting" | "reading" | "error";
  completed: number;
  total: number;
  fraction: number;
  game: { id: string; white: string; black: string; date: string } | null;
  error: string | null;
}
export const initialAnalysisProgress: AnalysisProgress = {
  status: "idle", completed: 0, total: 0, fraction: 0, game: null, error: null,
};
/** Only the newest games are read with the engine. Older games still count for openings and rating. */
export const ANALYSE_NEWEST = 150;

interface QueueDependencies {
  load: (playerId: string) => Promise<GameRecord[]>;
  parse: (pgn: string, username: string) => { id: string; white: string; black: string; date: string };
  analyze: (game: ReturnType<QueueDependencies["parse"]>, progress: (fraction: number) => void) => Promise<unknown>;
  save: (playerId: string, gameId: string, analysis: unknown) => Promise<void>;
  publish: (state: AnalysisProgress) => void;
  yieldUI: () => Promise<void>;
  exclusive: (work: () => Promise<void>) => Promise<void>;
  limit?: number;
}

const newestFirst = (a: GameRecord, b: GameRecord) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`) || b.id.localeCompare(a.id);

// The promise is shared across callers. The cross-tab lock encloses the whole queue.
export function createAnalysisQueue(deps: QueueDependencies) {
  const limit = deps.limit ?? ANALYSE_NEWEST;
  let running: Promise<void> | null = null;
  function run(playerId: string, username: string): Promise<void> {
    if (running) return running;
    let state = { ...initialAnalysisProgress, status: "waiting" as AnalysisProgress["status"] };
    deps.publish(state);
    running = deps.exclusive(async () => {
      while (true) {
        const records = await deps.load(playerId);
        const recent = [...records].sort(newestFirst).slice(0, limit);
        const pending = recent.filter((game) => game.analysis == null);
        state = { ...state, total: recent.length, completed: recent.length - pending.length };
        const record = pending[0];
        if (!record) {
          deps.publish({ ...state, status: "idle", fraction: 0, game: null, error: null });
          return;
        }
        await deps.yieldUI();
        const game = deps.parse(record.pgn, username);
        state = { ...state, status: "reading", fraction: 0, game, error: null };
        deps.publish(state);
        const analysis = await deps.analyze(game, (fraction) => {
          state = { ...state, fraction };
          deps.publish(state);
        });
        // Never advance until IndexedDB has committed this complete analysis.
        await deps.save(playerId, record.id, analysis);
      }
    }).catch((error: unknown) => {
      // Another tab took over a stalled reader: not an error for the player.
      if (error instanceof DOMException && error.name === "AbortError") { deps.publish({ ...state, status: "idle", game: null, error: null }); return; }
      deps.publish({ ...state, status: "error", error: error instanceof Error ? error.message : "Couldn't read this game. Try again." });
    }).finally(() => { running = null; });
    return running;
  }
  return { run };
}
