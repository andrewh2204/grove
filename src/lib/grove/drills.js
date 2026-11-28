// Opening drills: walking through a line, checking moves, hints, and mastery / spaced-review progress.
// A "line" is { id, c: 'w'|'b', name, moves: ['e4','e5',...], notes: [why each move], idea, level, custom? }.
import { Chess } from 'chess.js';
import { CLEAN_TO_MASTER, REVIEW_DAYS } from './openings.js';

export const DAY = 864e5;

// Progress for one line, stored per player (see SCHEMA.md, table "leaves").
export function newProgress() {
  return { clean: 0, mastered: false, stage: 0, due: 0, runs: 0, known: false, confirmed: false, lastRun: 0 };
}

// 'leaf' (mastered), 'dry' (mastered, review due), 'bud' (ready to learn), 'closed' (earlier line on the branch not mastered yet).
export function lineStatus(p, available, now = Date.now()) {
  p = p || newProgress();
  if (p.mastered) return p.due && p.due <= now ? 'dry' : 'leaf';
  return available ? 'bud' : 'closed';
}

export const isMyTurn = (line, ply) => (ply % 2 === 0) === (line.c === 'w');

export function gameAt(line, ply) { const g = new Chess(); for (let i = 0; i < ply; i++) g.move(line.moves[i]); return g; }
export const fenAt = (line, ply) => gameAt(line, ply).fen();

export function expectedMove(line, ply) {
  const m = gameAt(line, ply).move(line.moves[ply]);
  return { san: m.san, from: m.from, to: m.to, uci: m.from + m.to + (m.promotion || '') };
}

// The player tried to move from -> to at this ply. Returns { legal, correct, san, expected }.
export function checkMove(line, ply, from, to, promotion = 'q') {
  const g = gameAt(line, ply);
  let mv; try { mv = g.move({ from, to, promotion }); } catch { return { legal: false, correct: false }; }
  const exp = expectedMove(line, ply);
  return { legal: true, correct: mv.from === exp.from && mv.to === exp.to, san: mv.san, expected: exp };
}

// Progressive hints after wrong tries: 1 = try again, 2 = the idea + highlight the piece, 3 = show the move.
export function hintFor(line, ply, wrongCount) {
  const exp = expectedMove(line, ply); const why = (line.notes && line.notes[ply]) || '';
  if (wrongCount <= 1) return { level: 1, text: "That's not the line. Try again.", highlight: [] };
  if (wrongCount === 2) return { level: 2, text: `Hint: ${why}`.trim(), highlight: [exp.from] };
  return { level: 3, text: `Play ${exp.san}. ${why}`.trim(), highlight: [exp.from, exp.to] };
}

// Record a finished run. errors = number of moves that needed more than one try.
// Returns { progress, justMastered, message }.
export function recordRun(prev, errors, now = Date.now(), pace = 'steady') {
  const p = { ...(prev || newProgress()) };
  p.runs++; p.lastRun = now;
  p.history = [...(p.history || []), { t: now, errors }].slice(-10);
  const target = masteryTarget(pace);
  const clean = errors === 0;
  let justMastered = false, message;
  if (p.known && !p.confirmed) {
    if (clean) { p.confirmed = true; p.mastered = true; p.stage = 1; p.due = now + REVIEW_DAYS[1] * DAY; message = 'Confirmed. You already knew this one.'; }
    else { p.known = false; p.mastered = false; p.clean = 0; message = 'A couple of slips, so this one goes back to growing.'; }
    return { progress: p, justMastered: false, message };
  }
  if (p.mastered) {
    p.stage = clean ? Math.min(p.stage + 1, REVIEW_DAYS.length - 1) : 0;
    p.due = now + REVIEW_DAYS[p.stage] * DAY;
    message = clean ? `Still solid. Next review in ${REVIEW_DAYS[p.stage]} day${REVIEW_DAYS[p.stage] > 1 ? 's' : ''}.` : 'A slip or two. This one comes back tomorrow.';
  } else {
    p.clean = clean ? p.clean + 1 : 0;
    if (p.clean >= target) { p.mastered = true; p.stage = 0; p.due = now + DAY; justMastered = true; message = 'Mastered! A new leaf has grown.'; }
    else message = clean ? `Clean run ${p.clean} of ${target}.` : `Clean runs reset. ${target} clean in a row grows the leaf.`;
  }
  return { progress: p, justMastered, message };
}

// A line the player already plays correctly in their games: starts as a grown leaf; one clean run confirms it.
export function knownProgress(now = Date.now()) {
  return { ...newProgress(), known: true, confirmed: false, mastered: true, due: now + DAY };
}

/* ---------- Pacing: keep it challenging, never over their head ---------- */
// The aim is the "sweet spot": the player succeeds most of the time (about 70-85% clean runs) but not always.
// learningPace looks at the last 30 drill runs across all lines:
//   'fast'   (85%+ clean):  2 clean runs master a line, and one stretch line from the next level appears
//   'steady' (50-85% clean): the normal 3 clean runs
//   'gentle' (under 50% clean or a fresh start after a long break): lines are split into shorter chunks,
//            hints come after the first wrong try, and reviews come back sooner
export function learningPace(progressMap = {}, now = Date.now()) {
  const runs = [];
  for (const id in progressMap) for (const r of (progressMap[id] && progressMap[id].history) || []) runs.push(r);
  runs.sort((a, b) => b.t - a.t);
  const recent = runs.slice(0, 30);
  if (recent.length < 6) return 'steady';
  if (now - recent[0].t > 21 * DAY) return 'gentle';
  const clean = recent.filter((r) => r.errors === 0).length / recent.length;
  return clean >= 0.85 ? 'fast' : clean < 0.5 ? 'gentle' : 'steady';
}
export function masteryTarget(pace) { return pace === 'fast' ? 2 : CLEAN_TO_MASTER; }
export function hintAfter(pace) { return pace === 'gentle' ? 1 : 2; } // wrong tries before the idea hint appears

// For 'gentle' pace: split a long line into chunks the player learns one at a time (each chunk replays the
// moves before it automatically). Returns [{ from, to }] ply ranges; the last chunk ends at the line's end.
export function lineChunks(line, pace) {
  const n = line.moves.length;
  if (pace !== 'gentle' || n <= 8) return [{ from: 0, to: n }];
  const out = []; for (let a = 0; a < n; a += 6) out.push({ from: 0, to: Math.min(n, a + 6) });
  return out;
}

// Bot strength for "Grow from here": starts at the player's level and adapts to recent results
// so most games are winnable with effort. results: newest-last array of 'win' | 'loss' | 'draw'.
export function adaptBotLevel(baseLevel, results = []) {
  const last = results.slice(-3);
  let adj = 0;
  if (last.length === 3 && last.every((r) => r === 'win')) adj = 100;
  else if (last.length === 3 && last.every((r) => r === 'loss')) adj = -100;
  return Math.max(200, (baseLevel || 350) + adj);
}
