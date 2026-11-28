import { analyzeGame, getEngine, parseGame } from "@/lib/grove";
import { loadGames, saveGameAnalysis } from "./grove-storage";
import { createAnalysisQueue, initialAnalysisProgress, type AnalysisProgress } from "./grove-analysis-queue";

let state = initialAnalysisProgress;
const listeners = new Set<(state: AnalysisProgress) => void>();

const LOCK = "grove-game-analysis";
const BEAT = "grove-analysis-heartbeat";
const STALE_MS = 30_000; // a reader that hasn't moved in 30s is treated as stuck
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
function beat() { try { localStorage.setItem(BEAT, String(Date.now())); } catch { /* storage may be blocked */ } }
function lastBeat() { try { return Number(localStorage.getItem(BEAT) || 0); } catch { return 0; } }

// Only one tab reads games at a time. If the tab holding the job stops making progress
// (a frozen background tab, a closed laptop lid, the editor preview), another tab takes over
// instead of waiting forever.
async function exclusive(work: () => Promise<void>) {
  if (!navigator.locks) throw new Error("Background reading needs a newer browser. Try the latest Safari, Chrome, or Firefox.");
  for (;;) {
    const got = await navigator.locks.request(LOCK, { ifAvailable: true }, async (lock) => {
      if (!lock) return false;
      beat(); await work(); return true;
    });
    if (got) return;
    await sleep(5_000);
    if (Date.now() - lastBeat() > STALE_MS) {
      await navigator.locks.request(LOCK, { steal: true }, async () => { beat(); await work(); });
      return;
    }
  }
}

// Nothing starts at module evaluation: the provider starts this after hydration.
const queue = createAnalysisQueue({
  load: loadGames,
  parse: parseGame,
  analyze: (game, onProgress) => analyzeGame(game, (fen) => getEngine().evaluate(fen), onProgress),
  save: saveGameAnalysis,
  yieldUI: () => new Promise((resolve) => setTimeout(resolve, 0)),
  exclusive,
  publish: (next) => {
    if (next.status === "reading") beat();
    state = next; listeners.forEach((listener) => listener(next));
  },
});
export const startBackgroundAnalysis = queue.run;
export function subscribeAnalysis(listener: (state: AnalysisProgress) => void): () => void {
  listeners.add(listener);
  listener(state);
  return () => { listeners.delete(listener); };
}
