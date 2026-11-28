import { Chess } from "chess.js";
import { parseGame, learningPace, TAGS } from "@/lib/grove";
import type { GameRecord, LeafRecord, WeedPulledRecord } from "./grove-storage";
import type { TreeSummary } from "./grove-tree-summary";

/** One line the player can drill, with where it sits on their tree. */
export interface TrainLine {
  id: string;
  name: string;
  branch: string;
  status: "leaf" | "dry" | "bud" | "closed";
  known: boolean;
  /** Next review time for grown leaves (ms), 0 if none. */
  due: number;
  /** Clean runs so far towards growing this leaf. */
  clean: number;
}
export interface TrainLists {
  /** Leaves to look after first: dry leaves and lines you already play, oldest due first. */
  refresh: TrainLine[];
  /** Buds ready to learn, grouped by branch in tree order. */
  grow: { branch: string; lines: TrainLine[] }[];
  /** Grown leaves not due yet. */
  grown: TrainLine[];
  /** Lines waiting for the one before them. */
  waiting: number;
}

// Sorts every line on the tree into what to do now. Pure, so it can be tested.
export function trainingLists(tree: TreeSummary, progress: Record<string, any>): TrainLists {
  const refresh: TrainLine[] = [], grown: TrainLine[] = [], grow: TrainLists["grow"] = [];
  let waiting = 0;
  for (const color of ["w", "b"] as const) {
    for (const br of tree.branches[color]) {
      if (br.locked) continue;
      const buds: TrainLine[] = [];
      for (const l of br.lines) {
        const p = progress[l.id] ?? null;
        const item: TrainLine = { id: l.id, name: l.name, branch: `${br.name} · ${color === "w" ? "White" : "Black"}`, status: l.status, known: l.known, due: p?.due ?? 0, clean: p?.clean ?? 0 };
        if (l.status === "dry" || l.known) refresh.push(item);
        else if (l.status === "bud") buds.push(item);
        else if (l.status === "leaf") grown.push(item);
        else waiting++;
      }
      if (buds.length) grow.push({ branch: `${br.name} · ${color === "w" ? "White" : "Black"}`, lines: buds });
    }
  }
  refresh.sort((a, b) => (a.known === b.known ? a.due - b.due : a.known ? 1 : -1));
  grown.sort((a, b) => a.due - b.due);
  return { refresh, grow, grown, waiting };
}

/** A position from the player's own games where a weed grew. */
export interface WeedPosition {
  gameId: string;
  ply: number;
  fen: string;
  /** Who is to move (the player). */
  color: "w" | "b";
  played: string;
  best: string | null;
  /** Position after the move that was played, and the engine's best reply line from there. */
  after: string;
  refute: string[];
  opponent: string;
  date: string;
  moveNumber: number;
}

// Turns a weed's examples into board positions, skipping ones already pulled, newest first.
export function weedPositions(
  examples: { id: string; ply: number }[],
  records: GameRecord[],
  username: string,
  pulled: WeedPulledRecord[] = [],
  limit = 5,
): WeedPosition[] {
  const done = new Set(pulled.filter((w) => w.solved).map((w) => `${w.game_id}|${w.ply}`));
  const byId = new Map(records.map((r) => [r.id, r]));
  const out: WeedPosition[] = [];
  for (const ex of examples) {
    if (out.length >= limit) break;
    if (done.has(`${ex.id}|${ex.ply}`)) continue;
    const rec = byId.get(ex.id);
    if (!rec) continue;
    let g: any;
    try { g = parseGame(rec.pgn, username); } catch { continue; }
    const m = g.moves?.[ex.ply];
    const a = (rec.analysis as any)?.moves?.[ex.ply];
    if (!m || !a) continue;
    out.push({
      gameId: ex.id, ply: ex.ply, fen: m.before, color: ex.ply % 2 === 0 ? "w" : "b",
      played: m.san, best: a.best ?? null, after: m.after, refute: (rec.analysis as any)?.moves?.[ex.ply + 1]?.pv ?? [],
      opponent: g.color === "w" ? g.black : g.white, date: g.date ?? "",
      moveNumber: Math.floor(ex.ply / 2) + 1,
    });
  }
  return out;
}

/** Plain-word name and tip for a weed tag. */
export function weedInfo(tag: string): { name: string; tip: string } {
  const t = (TAGS as any)[tag];
  return { name: t?.name ?? "Disease", tip: t?.tip ?? "" };
}

/** The player's learning pace from all their saved leaves. */
export function paceFrom(leaves: LeafRecord[], now = Date.now()) {
  return learningPace(Object.fromEntries(leaves.map((l) => [l.line_id, l.progress])), now);
}

/** One thing the player did, for the History list. */
export interface HistoryItem {
  at: number;
  kind: "run" | "weed";
  title: string;
  detail: string;
  good: boolean;
  /** Search params for /train that open it again. */
  search: { line?: string; weed?: string; game?: string; ply?: number };
}

// Every drill run (from leaf progress history) and every weed pulled, newest first.
export function trainingHistory(
  leaves: LeafRecord[], pulled: WeedPulledRecord[], games: GameRecord[],
  lineNames: Record<string, { name?: string }>, limit = 100,
): HistoryItem[] {
  const items: HistoryItem[] = [];
  for (const leaf of leaves) {
    const p = leaf.progress as any;
    const name = lineNames[leaf.line_id]?.name ?? (leaf.custom_line as any)?.name ?? "An opening line";
    for (const r of p?.history ?? []) {
      items.push({ at: r.t, kind: "run", title: name, detail: r.errors === 0 ? "Clean run" : `${r.errors} move${r.errors > 1 ? "s" : ""} needed another try`, good: r.errors === 0, search: { line: leaf.line_id } });
    }
  }
  const byId = new Map(games.map((g) => [g.id, g]));
  for (const w of pulled) {
    const tag = ((byId.get(w.game_id)?.analysis as any)?.moves?.[w.ply]?.tags ?? [])[0] as string | undefined;
    const name = tag ? weedInfo(tag).name : "A weed";
    items.push({ at: Date.parse(w.at) || 0, kind: "weed", title: name, detail: w.solved ? "Treated: you found a better move" : "Shown the better move", good: w.solved,
      search: tag ? { weed: tag, game: w.game_id, ply: w.ply } : {} });
  }
  return items.sort((a, b) => b.at - a.at).slice(0, limit);
}

const PIECE: Record<string, string> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/**
 * Explains in plain words how the opponent punishes a move: plays the engine's best line from the
 * position after it (up to 6 half-moves), counting material, and stops where the player is furthest
 * behind. Trades that come out even are not called losses. Returns null when nothing is lost quickly.
 */
export function describeRefutation(fenAfter: string, pv: string[] | undefined): { text: string; square: string } | null {
  if (!pv?.length) return null;
  let g: Chess; try { g = new Chess(fenAfter); } catch { return null; }
  const them = g.turn(); const side = them === "w" ? "White" : "Black";
  const sans: string[] = []; const taken: { piece: string; sq: string; at: number }[] = [];
  let net = 0, regained = 0;
  for (let i = 0; i < Math.min(pv.length, 6); i++) {
    const u = pv[i]!; let m;
    try { m = g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || "q" }); } catch { break; }
    sans.push((m.color === "b" ? "…" : "") + m.san);
    if (g.isCheckmate()) return { text: `${side} answers ${sans.join(" ")}: checkmate.`, square: m.to };
    if (m.captured) {
      const v = VALUE[m.captured]!;
      if (m.color === them) { net -= v; taken.push({ piece: m.captured, sq: m.to, at: i }); } else { net += v; regained += v; }
    }
  }
  // Judge by where the line ends, so an even trade isn't called a loss.
  if (net > -2 || !taken.length) return null;
  const last = taken[taken.length - 1]!, biggest = [...taken].sort((a, b) => VALUE[b.piece]! - VALUE[a.piece]!)[0]!;
  const line = sans.slice(0, last.at + 1).join(" ");
  const what = regained === 0
    ? taken.map((t) => `your ${PIECE[t.piece]} on ${t.sq}`).join(" and ")
    : `${-net} points of material (about ${-net >= 9 ? "a queen" : -net >= 5 ? "a rook" : -net >= 3 ? "a knight or bishop" : "a pawn or two"})`;
  return { text: `${side} answers ${line}, and you lose ${what}.`, square: biggest.sq };
}
