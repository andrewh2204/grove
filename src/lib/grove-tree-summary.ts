import { buildTree, parseGame, snapshot, todayPlan } from "@/lib/grove";
import type { GameRecord, LeafRecord } from "./grove-storage";

export interface TreeLine { id: string; name: string; status: "leaf" | "dry" | "bud" | "closed"; known: boolean }
export interface TreeBranch { id: string; name: string; source: string; locked: boolean; opensAt?: number; games: number; lines: TreeLine[] }
export interface TreeSummary {
  rating: number | null;
  tclass: string;
  rings: number;
  nextUnlock: { at: number; pointsAway: number } | null;
  gamesAnalyzed: number;
  branches: { w: TreeBranch[]; b: TreeBranch[] };
  roots: { key: string; label: string; health: string; perGame: number }[];
  weeds: { tag: string; name: string; tip: string; count: number; perGame: number }[];
}
export interface TodayStep { type: string; title: string; subtitle: string }

// Only the supplied library derives chess facts. The tree is never persisted.
export async function deriveTree(records: GameRecord[], leaves: LeafRecord[], username: string) {
  const games = [];
  for (let i = 0; i < records.length; i++) {
    const record = records[i];
    if (!record) continue;
    games.push({ ...parseGame(record.pgn, username), analysis: record.analysis });
    if (i % 10 === 9) await new Promise((resolve) => setTimeout(resolve, 0));
  }
  const progress = Object.fromEntries(leaves.map((leaf) => [leaf.line_id, leaf.progress]));
  const tree: TreeSummary = buildTree({ games, progress });
  return { tree, plan: todayPlan(tree) as TodayStep[], startingSnapshot: snapshot(tree) as unknown };
}