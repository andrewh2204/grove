// Grove's personal tree: built from a player's own games, their rating and their line progress.
// Everything here is pure and deterministic, so the same inputs always draw the same tree.
import { Chess } from 'chess.js';
import { LEVELS, ALL_LINES } from './openings.js';
import { buildReport, TAGS, myElo, explainMove } from './analysis.js';
import { newProgress, lineStatus, knownProgress, learningPace } from './drills.js';

const DAY = 864e5;
const gameTime = (g) => Date.parse(`${(g.date || '').replace(/\./g, '-')}T${g.time || '00:00:00'}Z`) || 0;

/* ---------- Which rating unlocks things ---------- */

// The time control with the most games in the last 90 days (rapid wins ties).
export function pickUnlockClass(games, now = Date.now()) {
  const cnt = {};
  for (const g of games) if (g.color && now - gameTime(g) < 90 * DAY) cnt[g.tclass] = (cnt[g.tclass] || 0) + 1;
  const order = ['rapid', 'blitz', 'bullet', 'daily'];
  let best = 'rapid', n = -1;
  for (const c of order) if ((cnt[c] || 0) > n) { best = c; n = cnt[c] || 0; }
  return n > 0 ? best : 'rapid';
}

const median = (a) => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : Math.round((s[n / 2 - 1] + s[n / 2]) / 2)) : null; };

// How strong the player is right now, and the level they have genuinely reached.
//  - level: median rating of the last 20 rated games in this time control. Used to pick difficulty
//    (bot strength, which content to suggest). A median ignores one lucky streak or one bad night.
//  - unlockRating: the best 10-game median the player has ever held. Used for unlocks, so a slump never
//    re-locks anything, but a single lucky game doesn't unlock content they're not ready for either.
//  - accuracy: average Grove accuracy over the last 20 analysed games (shown to the player, used for pacing).
export function playingStrength(games, tclass) {
  const mine = games.filter((g) => g.color && g.tclass === tclass && myElo(g)).sort((a, b) => gameTime(a) - gameTime(b));
  const ratings = mine.map(myElo);
  const recent = ratings.slice(-20);
  let sustained = null;
  for (let i = 0; i < ratings.length; i++) {
    const w = ratings.slice(Math.max(0, i - 9), i + 1);
    if (w.length >= Math.min(10, ratings.length)) { const m = median(w); if (sustained === null || m > sustained) sustained = m; }
  }
  const analysed = mine.filter((g) => g.analysis && g.analysis.acc !== null && g.analysis.acc !== undefined).slice(-20);
  const accuracy = analysed.length ? Math.round(analysed.reduce((s, g) => s + g.analysis.acc, 0) / analysed.length * 10) / 10 : null;
  return { tclass, level: median(recent), latest: ratings.length ? ratings[ratings.length - 1] : null, unlockRating: sustained, accuracy, gamesUsed: recent.length };
}

// Kept for compatibility: the rating that unlocks branches (sustained best, see playingStrength).
export function unlockRating(games, tclass) { return playingStrength(games, tclass).unlockRating; }

export function unlockedLevels(rating) {
  return LEVELS.map((L, i) => i === 0 || (rating || 0) >= L.lo).reduce((a, ok, i) => (ok ? [...a, i] : a), []);
}

/* ---------- The player's own openings ---------- */

const cleanName = (n) => String(n || '').replace(/\s+\d.*$/, '').split(' ').slice(0, 4).join(' ').trim();

// Groups the player's games by opening for one colour. Returns most-played first:
// [{ key, color, name, count, share, wins, losses, draws, moves: [most common sequence, up to 12 plies] }]
export function detectOpenings(games, color) {
  const mine = games.filter((g) => g.color === color && g.moves && g.moves.length >= 4);
  const groups = new Map();
  for (const g of mine) {
    const key = g.moves.slice(0, 4).map((m) => m.san || m).join(' ');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(g);
  }
  const out = [];
  for (const [key, gs] of groups) {
    const names = {}; for (const g of gs) { const n = cleanName(g.opening); if (n) names[n] = (names[n] || 0) + 1; }
    const name = Object.entries(names).sort((a, b) => b[1] - a[1])[0]?.[0] || key;
    const seq = []; let pool = gs;
    for (let i = 0; i < 12; i++) {
      const c = {}; for (const g of pool) { const s = g.moves[i] && (g.moves[i].san || g.moves[i]); if (s && g.moves.slice(0, i).every((m, j) => (m.san || m) === seq[j])) c[s] = (c[s] || 0) + 1; }
      const top = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
      if (!top || top[1] < 2) break;
      seq.push(top[0]); pool = pool.filter((g) => (g.moves[i].san || g.moves[i]) === top[0]);
    }
    out.push({ key, color, name, count: gs.length, share: gs.length / mine.length,
      wins: gs.filter((g) => g.result === 'win').length, losses: gs.filter((g) => g.result === 'loss').length, draws: gs.filter((g) => g.result === 'draw').length, moves: seq });
  }
  return out.sort((a, b) => b.count - a.count);
}

// Library lines (any level) that start the same way as an opening the player uses.
// Matches on the player's usual sequence for at least 5 plies, so the Italian (3.Bc4) and the Ruy Lopez (3.Bb5) stay apart.
export function matchLibrary(opening, lines = ALL_LINES) {
  const seq = opening.moves.length ? opening.moves : opening.key.split(' ');
  const need = Math.min(5, seq.length);
  return lines.filter((l) => {
    if (l.c !== opening.color) return false;
    let k = 0; while (k < seq.length && k < l.moves.length && seq[k] === l.moves[k]) k++;
    return k >= need;
  });
}

// Lines the player already plays correctly: the game followed the line for its full length
// (or at least 10 plies) in 3 or more games.
export function knownLines(games, lines = ALL_LINES, minGames = 3) {
  const known = [];
  for (const l of lines) {
    const need = Math.min(l.moves.length, 10); let hits = 0;
    for (const g of games) {
      if (g.color !== l.c || !g.moves) continue;
      let k = 0; while (k < need && g.moves[k] && (g.moves[k].san || g.moves[k]) === l.moves[k]) k++;
      if (k >= need) hits++;
    }
    if (hits >= minGames) known.push(l.id);
  }
  return known;
}

// A custom line from the player's own most common sequence, with plain-English notes.
export function customLine(opening) {
  const moves = opening.moves.slice(0, Math.max(6, Math.min(opening.moves.length, 12)));
  const g = new Chess(); const notes = [];
  for (const san of moves) {
    const fen = g.fen(); let mv; try { mv = g.move(san); } catch { break; }
    notes.push(explainMove(fen, mv.from + mv.to + (mv.promotion || '')));
  }
  const id = `own-${opening.color}-${opening.key.replace(/[^a-z0-9]+/gi, '').toLowerCase()}`;
  return { id, c: opening.color, name: `${opening.name} (your line)`, moves: moves.slice(0, notes.length), notes, idea: 'Built from the way you usually play this opening.', level: null, custom: true, needsCheck: true };
}

// Checks a custom line with Stockfish: your moves that lose more than ~0.7 pawns get flagged with a better move.
export async function checkLine(line, engine, depth = 12) {
  const issues = []; const g = new Chess();
  for (let i = 0; i < line.moves.length; i++) {
    const mine = (i % 2 === 0) === (line.c === 'w'); const fen = g.fen();
    if (mine) {
      const before = await engine.evaluate(fen, depth);
      const mv = g.move(line.moves[i]);
      const after = await engine.evaluate(g.fen(), depth);
      const cp = (e) => (e.mate !== undefined && e.mate !== null ? (e.mate > 0 ? 1000 : -1000) : e.cp || 0);
      const loss = cp(before) + cp(after);
      if (loss > 70) issues.push({ ply: i, san: mv.san, loss, better: before.pv && before.pv[0] });
    } else g.move(line.moves[i]);
  }
  return { ok: issues.length === 0, issues };
}

/* ---------- Build the whole tree ---------- */

const ROOTS = [
  { key: 'safety', label: 'Piece safety', tags: ['hung', 'pawn'], limit: 0.5 },
  { key: 'tactics', label: 'Spotting free material', tags: ['missedWin'], limit: 0.4 },
  { key: 'mates', label: 'Checkmates', tags: ['missedMate', 'allowedMate'], limit: 0.2 },
  { key: 'clock', label: 'Using your clock', tags: ['lowTime'], limit: 0.3 },
];

// games: parsed games (parseGame output) with .analysis where available.
// progress: { [lineId]: progress } from the leaves table.
// Returns everything the screens need; see README.md for the shape.
export function buildTree({ games, progress = {}, unlockClass, now = Date.now() }) {
  const mine = games.filter((g) => g.color);
  const tclass = unlockClass || pickUnlockClass(mine, now);
  const strength = playingStrength(mine, tclass);
  const rating = strength.unlockRating;
  const open = unlockedLevels(rating);
  const nextLevel = LEVELS.find((L, i) => !open.includes(i));
  const lines = {}; const branches = { w: [], b: [] };
  const known = new Set(knownLines(mine));

  const status = (l, available) => lineStatus(progress[l.id] || (known.has(l.id) ? knownProgress(now) : null), available, now);
  const withStatus = (ls, alwaysOpen) => {
    let prevMastered = true;
    return ls.map((l) => {
      lines[l.id] = l;
      const p = progress[l.id] || (known.has(l.id) ? knownProgress(now) : newProgress());
      const s = status(l, alwaysOpen || prevMastered);
      prevMastered = p.mastered;
      return { id: l.id, name: l.name, status: s, known: !!p.known && !p.confirmed };
    });
  };

  const used = new Set();
  for (const color of ['w', 'b']) {
    // 1) Branches from the player's own openings (played 3+ times), most played first.
    for (const o of detectOpenings(mine, color).filter((o) => o.count >= 3).slice(0, 3)) {
      const lib = matchLibrary(o).filter((l) => open.includes(l.level) && !used.has(l.id));
      lib.forEach((l) => used.add(l.id));
      const ls = lib.length ? lib : (o.moves.length >= 6 ? [customLine(o)] : []);
      if (!ls.length) continue;
      branches[color].push({ id: `yours-${color}-${o.key.replace(/[^a-z0-9]+/gi, '').toLowerCase()}`, name: o.name, color, source: 'yours',
        games: o.count, share: o.share, record: { w: o.wins, l: o.losses, d: o.draws }, locked: false, lines: withStatus(ls, false) });
    }
    // 2) Library branches for each unlocked level, minus lines already on the player's own branches.
    for (const li of open) {
      const ls = LEVELS[li].lines.map((l) => ALL_LINES.find((x) => x.id === l.id)).filter((l) => l.c === color && !used.has(l.id));
      if (!ls.length) continue;
      branches[color].push({ id: `lib-${color}-${li}`, name: LEVELS[li].name, color, source: 'library', level: li,
        range: `${LEVELS[li].lo}–${LEVELS[li].hi}`, games: 0, locked: false, lines: withStatus(ls, false) });
    }
    // 3) The next level, shown as a faint locked branch with its target.
    if (nextLevel) branches[color].push({ id: `next-${color}`, name: nextLevel.name, color, source: 'library', level: LEVELS.indexOf(nextLevel),
      range: `${nextLevel.lo}–${nextLevel.hi}`, locked: true, opensAt: nextLevel.lo, lines: [] });
  }

  const report = buildReport(mine);
  const weeds = report.focus.filter((f) => f.tag !== 'plan').map((f) => ({ tag: f.tag, name: TAGS[f.tag].name, tip: TAGS[f.tag].tip, count: f.count, perGame: f.perGame, examples: (report.examples[f.tag] || []).slice(0, 12) }));
  const roots = ROOTS.map((r) => { const rate = report.n ? r.tags.reduce((s, t) => s + (report.tags[t] || 0), 0) / report.n : 0;
    return { key: r.key, label: r.label, health: !report.n ? 'unknown' : rate <= r.limit ? 'healthy' : 'needs care', perGame: rate }; });
  const fruit = []; for (const g of mine) for (const i of (g.analysis && g.analysis.br) || []) fruit.push({ gameId: g.id, ply: i, date: g.date });
  fruit.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  return {
    tclass, rating, level: strength.level, latest: strength.latest, accuracy: strength.accuracy, pace: learningPace(progress),
    rings: rating ? Math.floor(rating / 100) : 0,
    unlockedLevels: open, nextUnlock: nextLevel ? { at: nextLevel.lo, pointsAway: Math.max(0, nextLevel.lo - (rating || 0)) } : null,
    branches, lines, roots, weeds, fruit, gamesAnalyzed: report.n,
  };
}

/* ---------- Progress since planting ---------- */

export function countLeaves(tree) {
  let leaves = 0, buds = 0, dry = 0;
  for (const c of ['w', 'b']) for (const br of tree.branches[c]) for (const l of br.lines) { if (l.status === 'leaf') leaves++; else if (l.status === 'dry') { dry++; leaves++; } else if (l.status === 'bud') buds++; }
  return { leaves, buds, dry };
}

// Save this once at sign-up (players.start_snapshot); compare later with growthSince.
export function snapshot(tree, now = Date.now()) {
  const c = countLeaves(tree);
  return { at: now, rating: tree.rating, rings: tree.rings, leaves: c.leaves, weeds: tree.weeds.reduce((s, w) => s + w.count, 0) };
}
export function growthSince(tree, snap) {
  const c = countLeaves(tree);
  return { ratingGained: (tree.rating || 0) - (snap.rating || 0), ringsGained: tree.rings - snap.rings, leavesGrown: c.leaves - snap.leaves, days: Math.floor((Date.now() - snap.at) / DAY) };
}

/* ---------- Today's visit ---------- */

// Up to three steps: refresh dry leaves, pull a weed, grow one leaf. Any step may be missing.
export function todayPlan(tree) {
  const steps = []; const dry = []; let bud = null;
  for (const c of ['w', 'b']) for (const br of tree.branches[c]) for (const l of br.lines) {
    if ((l.status === 'dry' || l.known) && dry.length < 3) dry.push(l.id);
    if (l.status === 'bud' && !bud && br.source === 'yours') bud = { lineId: l.id, branchId: br.id };
  }
  if (!bud) for (const c of ['w', 'b']) for (const br of tree.branches[c]) for (const l of br.lines) if (!bud && l.status === 'bud') bud = { lineId: l.id, branchId: br.id };
  const confirming = dry.some((id) => { for (const c of ['w', 'b']) for (const br of tree.branches[c]) for (const l of br.lines) if (l.id === id && l.known) return true; return false; });
  if (dry.length) steps.push(confirming
    ? { type: 'refresh', title: `Confirm ${dry.length} line${dry.length > 1 ? 's' : ''} you already know`, subtitle: 'One quick run each and they count as grown', lineIds: dry }
    : { type: 'refresh', title: `Refresh ${dry.length} dry leaf${dry.length > 1 ? 'ves' : ''}`, subtitle: 'Quick review so your lines stick', lineIds: dry });
  const w = tree.weeds[0];
  if (w && w.examples.length) steps.push({ type: 'weed', title: `Pull a weed: ${w.name.toLowerCase()}`, subtitle: 'Fix a mistake from your own games', tag: w.tag, positions: w.examples.slice(0, 3) });
  if (bud) steps.push({ type: 'grow', title: `Grow a leaf: ${tree.lines[bud.lineId].name}`, subtitle: 'Learn the next line on your branch', ...bud });
  return steps;
}

/* ---------- Layout for drawing the tree ---------- */

function seeded(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Positions for an SVG of size width x height. The same tree + seed always gives the same picture.
// Returns { ground, trunk: { x, y, w, h, rings: [y] }, roots: [{ key, health, d }], boughs: [{ color, d }],
//   branches: [{ id, color, name, locked, opensAt, d, labelX, labelY }], leaves: [{ lineId, branchId, status, x, y }],
//   weeds: [{ tag, x, y }], fruit: [{ gameId, ply, x, y }] }
export function treeLayout(tree, { width = 360, height = 480, seed = 'grove' } = {}) {
  const rnd = seeded(String(seed)); const cx = width / 2, ground = height * 0.78;
  const trunkH = Math.min(height * 0.42, 90 + tree.rings * 14), trunkW = 18 + Math.min(tree.rings, 15) * 1.6;
  const top = ground - trunkH;
  const trunk = { x: cx - trunkW / 2, y: top, w: trunkW, h: trunkH, rings: Array.from({ length: Math.min(tree.rings, 20) }, (_, i) => ground - (i + 1) * (trunkH / (Math.min(tree.rings, 20) + 1))) };
  const roots = tree.roots.map((r, i) => { const dir = i % 2 ? 1 : -1, spread = 30 + i * 22; return { key: r.key, health: r.health, d: `M${cx} ${ground} C${cx + dir * spread * 0.4} ${ground + 18} ${cx + dir * spread} ${ground + 26 + i * 6} ${cx + dir * (spread + 26)} ${ground + 40 + i * 8}` }; });
  const boughs = []; const branches = []; const leaves = [];
  for (const color of ['w', 'b']) {
    const dir = color === 'w' ? -1 : 1; const list = tree.branches[color];
    const bx = cx + dir * width * 0.36, by = top - height * 0.12;
    boughs.push({ color, d: `M${cx + dir * trunkW * 0.3} ${top + 10} C${cx + dir * width * 0.12} ${top - 6} ${cx + dir * width * 0.26} ${by + 20} ${bx} ${by}` });
    list.forEach((br, i) => {
      const t = (i + 1) / (list.length + 1);
      const sx = cx + dir * (width * 0.08 + t * width * 0.26), sy = top + 4 - t * (top - by) * 0.9;
      const len = (br.locked ? 34 : 46 + Math.min(br.games || 0, 40) * 0.6) * (0.9 + rnd() * 0.2);
      const ang = -Math.PI / 2 + dir * (0.35 + t * 0.6 + rnd() * 0.15);
      const ex = sx + Math.cos(ang) * len, ey = sy + Math.sin(ang) * len;
      branches.push({ id: br.id, color, name: br.name, locked: br.locked, opensAt: br.opensAt, d: `M${sx.toFixed(1)} ${sy.toFixed(1)} Q${((sx + ex) / 2 + dir * 8).toFixed(1)} ${((sy + ey) / 2).toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`, labelX: ex, labelY: ey - 10 });
      br.lines.forEach((l, k) => {
        const f = (k + 1) / (br.lines.length + 1); const side = k % 2 ? 1 : -1;
        leaves.push({ lineId: l.id, branchId: br.id, status: l.status, x: +(sx + (ex - sx) * f + side * 7).toFixed(1), y: +(sy + (ey - sy) * f - 5 + side * 3).toFixed(1) });
      });
    });
  }
  const weeds = tree.weeds.slice(0, 4).map((w, i) => ({ tag: w.tag, x: cx + (i % 2 ? 1 : -1) * (trunkW + 24 + i * 18), y: ground }));
  const fruit = tree.fruit.slice(0, 5).map((f, i) => { const b = branches[(i * 3) % Math.max(1, branches.length)]; return { gameId: f.gameId, ply: f.ply, x: b ? b.labelX - 10 : cx, y: b ? b.labelY + 22 : top }; });
  return { width, height, ground, trunk, roots, boughs, branches, leaves, weeds, fruit };
}
