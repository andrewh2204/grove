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
export function recordRun(prev, errors, now = Date.now()) {
  const p = { ...(prev || newProgress()) };
  p.runs++; p.lastRun = now;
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
    if (p.clean >= CLEAN_TO_MASTER) { p.mastered = true; p.stage = 0; p.due = now + DAY; justMastered = true; message = 'Mastered! A new leaf has grown.'; }
    else message = clean ? `Clean run ${p.clean} of ${CLEAN_TO_MASTER}.` : `Clean runs reset. ${CLEAN_TO_MASTER} clean in a row grows the leaf.`;
  }
  return { progress: p, justMastered, message };
}

// A line the player already plays correctly in their games: starts as a grown leaf; one clean run confirms it.
export function knownProgress(now = Date.now()) {
  return { ...newProgress(), known: true, confirmed: false, mastered: true, due: now + DAY };
}
