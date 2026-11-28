import { buildTree, parseGame, snapshot, todayPlan } from "@/lib/grove";
import type { GameRecord, LeafRecord } from "./grove-storage";

export interface TreeLine { id: string; name: string; status: "leaf" | "dry" | "bud" | "closed"; known: boolean }
export interface TreeBranch { id: string; name: string; source: string; locked: boolean; opensAt?: number; games: number; lines: TreeLine[] }
export interface TreeSummary {
  /** Best 10-game median ever held; decides unlocks and never drops. */
  rating: number | null;
  /** Median of the last 20 games; decides difficulty. */
  level: number | null;
  tclass: string;
  rings: number;
  nextUnlock: { at: number; pointsAway: number } | null;
  gamesAnalyzed: number;
  branches: { w: TreeBranch[]; b: TreeBranch[] };
  roots: { key: string; label: string; health: string; perGame: number }[];
  weeds: { tag: string; name: string; tip: string; count: number; perGame: number }[];
  fruit: { gameId: string; ply: number; date?: string }[];
  lines: Record<string, { id: string; name: string; idea?: string; moves?: string[] }>;
}
/** Plain facts about a brilliant move, for the fruit sheet. */
export interface FruitDetail { gameId: string; ply: number; opponent: string; date: string; san: string; moveNumber: number; color: "w" | "b" }
export interface TodayStep { type: string; title: string; subtitle: string }

// Parsing a PGN is the slow part of building the tree, and a game's PGN never changes,
// so each game is parsed once per session. Without this, rebuilding the tree after every
// analysed game re-parsed hundreds of games and the tree never finished appearing.
const parsed = new Map<string, ReturnType<typeof parseGame>>();
function parseOnce(record: GameRecord, username: string) {
  const key = `${username}|${record.id}`;
  let g = parsed.get(key);
  if (!g) { g = parseGame(record.pgn, username); parsed.set(key, g); }
  return g;
}

// Only the supplied library derives chess facts. The tree is never persisted.
export async function deriveTree(records: GameRecord[], leaves: LeafRecord[], username: string) {
  const games = [];
  for (let i = 0; i < records.length; i++) {
    const record = records[i];
    if (!record) continue;
    const fresh = !parsed.has(`${username}|${record.id}`);
    games.push({ ...parseOnce(record, username), analysis: record.analysis });
    if (fresh && i % 10 === 9) await new Promise((resolve) => setTimeout(resolve, 0));
  }
  const progress = Object.fromEntries(leaves.map((leaf) => [leaf.line_id, leaf.progress]));
  const tree: TreeSummary = buildTree({ games, progress });
  const fruitDetails: Record<string, FruitDetail> = {};
  for (const f of tree.fruit.slice(0, 5)) {
    const g = games.find((x) => x.id === f.gameId);
    if (!g) continue;
    const move = g.moves?.[f.ply];
    fruitDetails[`${f.gameId}|${f.ply}`] = { gameId: f.gameId, ply: f.ply, opponent: g.color === "w" ? g.black : g.white, date: g.date ?? "", san: move?.san ?? String(move ?? ""), moveNumber: Math.floor(f.ply / 2) + 1, color: f.ply % 2 === 0 ? "w" : "b" };
  }
  return { tree, fruitDetails, plan: todayPlan(tree) as TodayStep[], startingSnapshot: snapshot(tree) as unknown };
}
