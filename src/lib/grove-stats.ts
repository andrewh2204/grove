// Player stats, worked out from the games saved on this device. Pure functions, so they're easy to test.
import type { GameRecord } from "./grove-storage";

export type TimeClass = "all" | "bullet" | "blitz" | "rapid" | "daily";
type Res = "win" | "loss" | "draw";
type Analysis = { acc?: number | null; br?: number[]; moves?: { cls: string; tags: string[]; phase: string }[] };

export interface Tally { n: number; w: number; l: number; d: number }
export interface Stats {
  games: number;
  analysed: number;
  record: Tally;
  asWhite: Tally;
  asBlack: Tally;
  rating: { current: number | null; peak: number | null; peakDate: string | null; low: number | null; change30: number | null; series: { date: string; elo: number }[]; tclass: Exclude<TimeClass, "all"> | null };
  accuracy: { avg: number | null; best: number | null; bestGameId: string | null };
  moves: { brilliant: number; best: number; blunders: number; mistakes: number; inaccuracies: number; mine: number; lastBrilliant: { id: string; ply: number } | null };
  phase: { opening: number; middlegame: number; endgame: number };
  tags: Record<string, number>;
  endings: { won: Record<string, number>; lost: Record<string, number>; drawn: Record<string, number> };
  streak: { best: number; current: number; currentKind: Res | null };
  length: { avgMoves: number | null; shortestWin: { id: string; moves: number } | null; longest: { id: string; moves: number } | null };
  opponents: { avgRating: number | null; bestWin: { id: string; name: string; elo: number; date: string } | null; vsHigher: Tally; vsSimilar: Tally; vsLower: Tally };
  openings: { w: { name: string; t: Tally }[]; b: { name: string; t: Tally }[] };
  firstMoves: { name: string; t: Tally }[];
  repliesToE4: { name: string; t: Tally }[];
  repliesToD4: { name: string; t: Tally }[];
  timeOfDay: { label: string; t: Tally }[];
  timeClasses: { tclass: string; n: number }[];
  busiestDay: { date: string; n: number } | null;
}

const empty = (): Tally => ({ n: 0, w: 0, l: 0, d: 0 });
function add(t: Tally, r: string) { t.n++; if (r === "win") t.w++; else if (r === "loss") t.l++; else if (r === "draw") t.d++; }
export const winPct = (t: Tally) => (t.n ? Math.round((t.w / t.n) * 100) : 0);
export const scorePct = (t: Tally) => (t.n ? Math.round(((t.w + t.d / 2) / t.n) * 100) : 0);

/** "Italian Game Two Knights Defense Modern" -> "Italian Game": cut at the first naming word. */
export function openingFamily(name: string): string {
  const words = name.replace(/[^A-Za-z' -]/g, " ").split(/\s+/).filter(Boolean);
  if (!words.length) return "Unknown";
  const stop = words.findIndex((w, i) => i > 0 && i < 6 && /^(Game|Opening|Defense|Defence|Gambit|Attack|System|Variation)$/i.test(w));
  return words.slice(0, stop >= 0 ? stop + 1 : Math.min(3, words.length)).join(" ");
}

/** Moves of a PGN as plain SAN tokens (no clocks, comments, numbers or result). */
export function pgnMoves(pgn: string): string[] {
  const body = pgn.replace(/^\[.*\]\s*$/gm, "").replace(/\{[^}]*\}/g, " ").replace(/\([^)]*\)/g, " ").replace(/\$\d+/g, " ");
  return body.split(/\s+/).filter((t) => t && !/^\d+\.(\.\.)?$/.test(t) && !/^\d+\.\.\.$/.test(t) && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t))
    .map((t) => t.replace(/^\d+\.(\.\.)?/, "")).filter(Boolean);
}

/** How a game ended, from the PGN Termination header (Chess.com wording, with Lichess fallbacks). */
export function ending(pgn: string): string {
  const t = (/\[Termination "([^"]+)"\]/.exec(pgn)?.[1] ?? "").toLowerCase();
  if (t.includes("checkmate")) return "Checkmate";
  if (t.includes("resign")) return "Resignation";
  if (t.includes("abandon")) return "Abandoned";
  if (t.includes("timeout vs insufficient") || t.includes("insufficient")) return "Insufficient material";
  if (t.includes("on time") || t.includes("time forfeit") || t.includes("timeout")) return "Time";
  if (t.includes("repetition")) return "Repetition";
  if (t.includes("stalemate")) return "Stalemate";
  if (t.includes("agreement")) return "Agreement";
  if (t.includes("50-move") || t.includes("50 move")) return "50-move rule";
  return "Other";
}

const myElo = (g: GameRecord) => (g.color === "w" ? g.white_elo : g.color === "b" ? g.black_elo : null);
const oppElo = (g: GameRecord) => (g.color === "w" ? g.black_elo : g.color === "b" ? g.white_elo : null);
const oppName = (g: GameRecord) => (g.color === "w" ? /\[Black "([^"]+)"\]/ : /\[White "([^"]+)"\]/).exec(g.pgn)?.[1] ?? "?";
const when = (g: GameRecord) => `${g.date}T${g.time || "00:00:00"}`;

function ranked(map: Map<string, Tally>, limit = 6) {
  return [...map.entries()].map(([name, t]) => ({ name, t })).sort((a, b) => b.t.n - a.t.n || a.name.localeCompare(b.name)).slice(0, limit);
}
function bump(map: Map<string, Tally>, key: string, r: string) { const t = map.get(key) ?? empty(); add(t, r); map.set(key, t); }

export function playerStats(all: GameRecord[], tclass: TimeClass = "all", now = Date.now()): Stats {
  const mine = all.filter((g) => g.color === "w" || g.color === "b");
  const classCounts = new Map<string, number>();
  for (const g of mine) classCounts.set(g.tclass, (classCounts.get(g.tclass) ?? 0) + 1);
  const games = mine.filter((g) => tclass === "all" || g.tclass === tclass).sort((a, b) => when(a).localeCompare(when(b)));

  // Rating only makes sense inside one time class: the chosen one, or the one you play most.
  const ratingClass = (tclass !== "all" ? tclass : ([...classCounts.entries()].filter(([c]) => c !== "other").sort((a, b) => b[1] - a[1])[0]?.[0] ?? null)) as Stats["rating"]["tclass"];
  const series = mine.filter((g) => g.tclass === ratingClass && myElo(g)).sort((a, b) => when(a).localeCompare(when(b))).map((g) => ({ date: g.date, elo: myElo(g)! }));
  let peak: { elo: number; date: string } | null = null, low: number | null = null;
  for (const p of series) { if (!peak || p.elo > peak.elo) peak = { elo: p.elo, date: p.date }; if (low === null || p.elo < low) low = p.elo; }
  const cutoff = new Date(now - 30 * 864e5).toISOString().slice(0, 10);
  const before30 = [...series].reverse().find((p) => p.date < cutoff);
  const current = series.length ? series[series.length - 1]!.elo : null;

  const s: Stats = {
    games: games.length, analysed: 0, record: empty(), asWhite: empty(), asBlack: empty(),
    rating: { current, peak: peak?.elo ?? null, peakDate: peak?.date ?? null, low, change30: current !== null && before30 && series[series.length - 1]!.date >= cutoff ? current - before30.elo : null, series, tclass: ratingClass },
    accuracy: { avg: null, best: null, bestGameId: null },
    moves: { brilliant: 0, best: 0, blunders: 0, mistakes: 0, inaccuracies: 0, mine: 0, lastBrilliant: null },
    phase: { opening: 0, middlegame: 0, endgame: 0 }, tags: {},
    endings: { won: {}, lost: {}, drawn: {} },
    streak: { best: 0, current: 0, currentKind: null },
    length: { avgMoves: null, shortestWin: null, longest: null },
    opponents: { avgRating: null, bestWin: null, vsHigher: empty(), vsSimilar: empty(), vsLower: empty() },
    openings: { w: [], b: [] }, firstMoves: [], repliesToE4: [], repliesToD4: [], timeOfDay: [],
    timeClasses: [...classCounts.entries()].map(([c, n]) => ({ tclass: c, n })).sort((a, b) => b.n - a.n),
    busiestDay: null,
  };

  const openW = new Map<string, Tally>(), openB = new Map<string, Tally>(), first = new Map<string, Tally>(), vsE4 = new Map<string, Tally>(), vsD4 = new Map<string, Tally>();
  const tod = new Map<string, Tally>([["Morning", empty()], ["Afternoon", empty()], ["Evening", empty()], ["Night", empty()]]);
  const perDay = new Map<string, number>();
  let accSum = 0, accN = 0, oppSum = 0, oppN = 0, lenSum = 0, lenN = 0, run = 0, runKind: string | null = null;

  for (const g of games) {
    const r = g.result;
    add(s.record, r); add(g.color === "w" ? s.asWhite : s.asBlack, r);
    // streaks count wins in a row; current streak is whatever the latest results repeat
    if (r === runKind) run++; else { run = 1; runKind = r; }
    if (r === "win") s.streak.best = Math.max(s.streak.best, run);
    const end = ending(g.pgn);
    const bucket = r === "win" ? s.endings.won : r === "loss" ? s.endings.lost : s.endings.drawn;
    bucket[end] = (bucket[end] ?? 0) + 1;

    const toks = pgnMoves(g.pgn), moves = Math.ceil(toks.length / 2);
    if (moves) {
      lenSum += moves; lenN++;
      if (r === "win" && (!s.length.shortestWin || moves < s.length.shortestWin.moves)) s.length.shortestWin = { id: g.id, moves };
      if (!s.length.longest || moves > s.length.longest.moves) s.length.longest = { id: g.id, moves };
    }
    if (g.color === "w" && toks[0]) bump(first, `1.${toks[0]}`, r);
    if (g.color === "b" && toks[0] === "e4" && toks[1]) bump(vsE4, `1…${toks[1]}`, r);
    if (g.color === "b" && toks[0] === "d4" && toks[1]) bump(vsD4, `1…${toks[1]}`, r);
    bump(g.color === "w" ? openW : openB, openingFamily(g.opening || ""), r);

    const me = myElo(g), op = oppElo(g);
    if (op) {
      oppSum += op; oppN++;
      if (me) add(op - me > 50 ? s.opponents.vsHigher : me - op > 50 ? s.opponents.vsLower : s.opponents.vsSimilar, r);
      if (r === "win" && (!s.opponents.bestWin || op > s.opponents.bestWin.elo)) s.opponents.bestWin = { id: g.id, name: oppName(g), elo: op, date: g.date };
    }
    const d = new Date(`${g.date}T${g.time || "12:00:00"}Z`);
    if (!Number.isNaN(d.getTime())) {
      const h = d.getHours();
      add(tod.get(h >= 5 && h < 12 ? "Morning" : h < 17 && h >= 12 ? "Afternoon" : h >= 17 && h < 22 ? "Evening" : "Night")!, r);
    }
    perDay.set(g.date, (perDay.get(g.date) ?? 0) + 1);

    const a = g.analysis as Analysis | null;
    if (a?.moves) {
      s.analysed++;
      if (typeof a.acc === "number") { accSum += a.acc; accN++; if (s.accuracy.best === null || a.acc > s.accuracy.best) { s.accuracy.best = a.acc; s.accuracy.bestGameId = g.id; } }
      for (const ply of a.br ?? []) { s.moves.brilliant++; s.moves.lastBrilliant = { id: g.id, ply }; }
      a.moves.forEach((m, i) => {
        if (g.color !== (i % 2 === 0 ? "w" : "b")) return;
        s.moves.mine++;
        if (m.cls === "best") s.moves.best++;
        else if (m.cls === "blunder") s.moves.blunders++;
        else if (m.cls === "mistake") s.moves.mistakes++;
        else if (m.cls === "inaccuracy") s.moves.inaccuracies++;
        if ((m.cls === "blunder" || m.cls === "mistake") && m.phase in s.phase) s.phase[m.phase as keyof Stats["phase"]]++;
        for (const t of m.tags ?? []) s.tags[t] = (s.tags[t] ?? 0) + 1;
      });
    }
  }
  s.streak.current = run; s.streak.currentKind = (runKind as Res) ?? null;
  s.accuracy.avg = accN ? Math.round((accSum / accN) * 10) / 10 : null;
  s.opponents.avgRating = oppN ? Math.round(oppSum / oppN) : null;
  s.length.avgMoves = lenN ? Math.round(lenSum / lenN) : null;
  s.openings = { w: ranked(openW), b: ranked(openB) };
  s.firstMoves = ranked(first, 4); s.repliesToE4 = ranked(vsE4, 4); s.repliesToD4 = ranked(vsD4, 4);
  s.timeOfDay = [...tod.entries()].map(([label, t]) => ({ label, t }));
  const busiest = [...perDay.entries()].sort((a, b) => b[1] - a[1])[0];
  s.busiestDay = busiest ? { date: busiest[0], n: busiest[1] } : null;
  return s;
}
