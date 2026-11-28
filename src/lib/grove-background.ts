import { analyzeGame, getEngine, parseGame } from "@/lib/grove";
import { loadGames, saveGameAnalysis } from "./grove-storage";
import { createAnalysisQueue, initialAnalysisProgress, type AnalysisProgress } from "./grove-analysis-queue";

let state = initialAnalysisProgress;
const listeners = new Set<(state: AnalysisProgress) => void>();

// Nothing starts at module evaluation: the provider starts this after hydration.
const queue = createAnalysisQueue({
  load: loadGames,
  parse: parseGame,
  analyze: (game, onProgress) => analyzeGame(game, (fen) => getEngine().evaluate(fen), onProgress),
  save: saveGameAnalysis,
  yieldUI: () => new Promise((resolve) => setTimeout(resolve, 0)),
  exclusive: async (work) => {
    if (!navigator.locks) throw new Error("Background reading needs a newer browser. Try the latest Safari, Chrome, or Firefox.");
    await navigator.locks.request("grove-game-analysis", work);
  },
  publish: (next) => { state = next; listeners.forEach((listener) => listener(next)); },
});
export const startBackgroundAnalysis = queue.run;
export function subscribeAnalysis(listener: (state: AnalysisProgress) => void): () => void {
  listeners.add(listener);
  listener(state);
  return () => { listeners.delete(listener); };
}