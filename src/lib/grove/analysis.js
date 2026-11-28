// Grove analysis: PGN parsing, engine-backed game analysis, mistake tagging, move judging and explanations.
// Pure functions. The engine is passed in as evalFn(fen) so this file never touches the DOM or workers.
import { Chess } from 'chess.js';

const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export function splitPgns(text) {
  const out = []; let cur = []; let seenMoves = false;
  for (const raw of String(text).replace(/\r/g, '').split('\n')) {
    const line = raw.trim();
    if (line.startsWith('[') && seenMoves) { out.push(cur.join('\n')); cur = []; seenMoves = false; }
    if (line && !line.startsWith('[')) seenMoves = true;
    cur.push(raw);
  }
  if (seenMoves) out.push(cur.join('\n'));
  return out.map(s => s.trim()).filter(Boolean);
}

function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }

function clkSecs(c) {
  const m = /%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(c || ''); return m ? (+m[1]) * 3600 + (+m[2]) * 60 + parseFloat(m[3]) : null;
}

export function parseGame(pgn, username) {
  const c = new Chess();
  // Chess.com sometimes puts the first move on the same line as headers when copied; normalise.
  const clean = pgn.replace(/\]\s*1\./, ']\n\n1.').replace(/(\])\s*\n(?=\d)/, '$1\n\n');
  c.loadPgn(clean);
  const h = c.getHeaders();
  const comments = {}; for (const x of c.getComments()) comments[x.fen] = x.comment;
  const hist = c.history({ verbose: true });
  const u = (username || '').toLowerCase();
  const color = (h.White || '').toLowerCase() === u ? 'w' : (h.Black || '').toLowerCase() === u ? 'b' : null;
  const moves = hist.map(m => ({ san: m.san, uci: m.from + m.to + (m.promotion || ''), from: m.from, to: m.to, before: m.before, after: m.after, clk: clkSecs(comments[m.after]) }));
  const res = h.Result || '*';
  let result = 'draw';
  if (res === '1-0') result = color === 'w' ? 'win' : 'loss';
  else if (res === '0-1') result = color === 'b' ? 'win' : 'loss';
  else if (res === '*') result = 'unknown';
  const id = h.Link ? 'g' + hash(h.Link) : 'g' + hash([h.Date, h.White, h.Black, moves.map(m => m.san).join(' ')].join('|'));
  let opening = h.Opening || '';
  if (!opening && h.ECOUrl) opening = decodeURIComponent(h.ECOUrl.split('/').pop()).replace(/-/g, ' ').replace(/\.\.\./g, '…');
  const famMoves = moves.slice(0, 4).map(m => m.san);
  const family = famMoves.map((s, i) => (i % 2 === 0 ? (i / 2 + 1) + '.' : '') + s).join(' ');
  return {
    id, pgn, color, result,
    white: h.White || '?', black: h.Black || '?',
    whiteElo: +h.WhiteElo || null, blackElo: +h.BlackElo || null,
    date: (h.UTCDate || h.Date || '').replace(/\./g, '-'),
    time: h.UTCTime || h.StartTime || '',
    tc: h.TimeControl || '', tclass: timeClass(h.TimeControl), termination: h.Termination || '',
    eco: h.ECO || '', opening: opening || family, family,
    moves, analysis: null,
  };
}

// 'bullet' | 'blitz' | 'rapid' | 'daily' | 'other', from a PGN TimeControl like "600", "180+2" or "1/86400".
export function timeClass(tc) {
  if (!tc || tc === '-') return 'other';
  if (String(tc).includes('/')) return 'daily';
  const [base, inc = 0] = String(tc).split('+').map(Number);
  const t = base + 40 * inc;
  return t < 180 ? 'bullet' : t < 600 ? 'blitz' : 'rapid';
}

export function myElo(g) { return g.color === 'w' ? g.whiteElo : g.color === 'b' ? g.blackElo : null; }

function material(fen, color) {
  let s = 0;
  for (const ch of fen.split(' ')[0]) {
    const l = ch.toLowerCase(); if (!(l in VAL)) continue;
    const mine = (ch === l) === (color === 'b');
    s += mine ? VAL[l] : -VAL[l];
  }
  return s;
}
function nonPawn(fen) { let s = 0; for (const ch of fen.split(' ')[0]) { const l = ch.toLowerCase(); if ('nbrq'.includes(l)) s += VAL[l]; } return s; }

// Play a UCI line from a FEN; returns fen after up to n plies.
function playLine(fen, uciList, n) {
  const c = new Chess(fen); let f = fen;
  for (const u of (uciList || []).slice(0, n)) {
    try { c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); f = c.fen(); } catch { break; }
  }
  return f;
}

export function winPct(cpWhite) {
  const cp = Math.max(-1000, Math.min(1000, cpWhite));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}
function moveAcc(drop) { return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * drop) - 3.1669)); }

// evalFn(fen) -> Promise<{cp?:number, mate?:number, pv:string[]}> (side-to-move perspective)
export async function analyzeGame(g, evalFn, onProgress) {
  const fens = [g.moves[0]?.before || new Chess().fen(), ...g.moves.map(m => m.after)];
  const pos = [];
  for (let i = 0; i < fens.length; i++) {
    const c = new Chess(fens[i]); const stm = fens[i].split(' ')[1];
    let e;
    if (c.isCheckmate()) e = { mate: 0, pv: [] };
    else if (c.isDraw() || c.isStalemate()) e = { cp: 0, pv: [] };
    else e = await evalFn(fens[i]);
    const sgn = stm === 'w' ? 1 : -1;
    let w, mate = null;
    if (e.mate !== undefined && e.mate !== null) {
      mate = e.mate === 0 ? -sgn * 0.5 : sgn * e.mate; // white persp; ±0.5 => mated on board
      w = mate > 0 ? 10000 - Math.abs(e.mate) : -10000 + Math.abs(e.mate);
    } else w = sgn * e.cp;
    pos.push({ w, mate, best: (e.pv || [])[0] || null, pv: (e.pv || []).slice(0, 6) });
    onProgress && onProgress((i + 1) / fens.length);
  }
  const moves = g.moves.map((m, i) => {
    const mover = i % 2 === 0 ? 'w' : 'b';
    const a = pos[i], b = pos[i + 1];
    const sgn = mover === 'w' ? 1 : -1;
    const before = mover === 'w' ? winPct(a.w) : 100 - winPct(a.w);
    const after = mover === 'w' ? winPct(b.w) : 100 - winPct(b.w);
    const drop = m.uci === a.best ? 0 : Math.max(0, before - after);
    let cls = drop >= 30 ? 'blunder' : drop >= 20 ? 'mistake' : drop >= 10 ? 'inaccuracy' : (m.uci === a.best ? 'best' : 'good');
    const tags = [];
    const hadMate = a.mate !== null && a.mate * sgn > 0;
    const facesMate = b.mate !== null && b.mate * sgn < 0 && !(a.mate !== null && a.mate * sgn < 0);
    if (hadMate && !(b.mate !== null && b.mate * sgn > 0)) { tags.push('missedMate'); if (cls === 'good' || cls === 'best') cls = 'inaccuracy'; }
    if (facesMate && Math.abs(b.mate) < 6) tags.push('allowedMate');
    if (drop >= 20 && !facesMate) {
      const m0 = material(m.before, mover);
      const actual = material(playLine(m.after, b.pv, 4), mover) - m0;
      const bestGain = material(playLine(m.before, a.pv, 3), mover) - m0;
      if (actual <= -3) tags.push('hung');
      else if (actual <= -1) tags.push('pawn');
      if (bestGain >= 3 && bestGain - actual >= 3) tags.push('missedWin');
      if (!tags.length) tags.push('plan');
    }
    if (drop >= 20 && m.clk !== null && m.clk < 30) tags.push('lowTime');
    const np = nonPawn(m.before);
    const phase = i < 20 && np > 40 ? 'opening' : np <= 26 ? 'endgame' : 'middlegame';
    const bril = drop < 3 && before < 92 && after >= 40 && b.pv && b.pv.length && isSacrifice(m.before, m.after, b.pv, mover);
    return { drop: Math.round(drop * 10) / 10, acc: moveAcc(drop), cls, tags, phase, best: a.best, pv: a.pv, w: b.w, mate: b.mate, bril };
  });
  const mine = moves.filter((_, i) => g.color === (i % 2 === 0 ? 'w' : 'b'));
  const acc = mine.length ? mine.reduce((s, x) => s + x.acc, 0) / mine.length : null;
  const firstBig = moves.findIndex((x, i) => g.color === (i % 2 === 0 ? 'w' : 'b') && (x.cls === 'blunder' || x.cls === 'mistake'));
  const br = moves.map((x, i) => x.bril && g.color === (i % 2 === 0 ? 'w' : 'b') ? i : -1).filter(i => i >= 0);
  return { v: 1, br, start: pos[0].w, moves, acc: acc === null ? null : Math.round(acc * 10) / 10, firstBig };
}

export const TAGS = {
  hung: { name: 'Hanging pieces', short: 'Hung a piece', tip: 'Before every move, ask: "What can my opponent capture after this?" Check every piece you just left behind.' },
  missedWin: { name: 'Missed free material', short: 'Missed a win of material', tip: 'Each turn, scan the opponent\'s pieces: is anything undefended or attacked more times than it\'s defended? Take it.' },
  pawn: { name: 'Dropping pawns', short: 'Lost a pawn', tip: 'Pawns add up. Before moving, check which pawns lose their defender.' },
  allowedMate: { name: 'Walking into mate', short: 'Allowed a mating attack', tip: 'Look at every check your opponent has after your move. Give your king an escape square (luft) early.' },
  missedMate: { name: 'Missed checkmates', short: 'Missed a checkmate', tip: 'Checks first: when you\'re attacking, look at every check before any other move.' },
  plan: { name: 'Weak plans', short: 'Weak move (no tactic)', tip: 'Get pieces out, castle, take the center. Don\'t move the same piece twice in the opening without a reason.' },
  lowTime: { name: 'Time trouble', short: 'Under 30 seconds', tip: 'Spend less time early in quiet positions. Aim to have half your clock left by move 20.' },
};

export function buildReport(games) {
  const done = games.filter(g => g.analysis && g.color);
  const n = done.length;
  const r = { n, total: games.length, w: 0, l: 0, d: 0, acc: null, blunders: 0, mistakes: 0, tags: {}, phase: { opening: 0, middlegame: 0, endgame: 0 }, openings: { w: {}, b: {} }, examples: {}, elo: null, eloSeries: [] };
  let accSum = 0, accN = 0;
  const sorted = [...games].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  for (const g of sorted) { const e = myElo(g); if (e) r.eloSeries.push(e); }
  r.elo = r.eloSeries.length ? r.eloSeries[r.eloSeries.length - 1] : null;
  for (const g of done) {
    if (g.result === 'win') r.w++; else if (g.result === 'loss') r.l++; else if (g.result === 'draw') r.d++;
    if (g.analysis.acc !== null) { accSum += g.analysis.acc; accN++; }
    const fam = g.opening; const ob = r.openings[g.color];
    ob[fam] = ob[fam] || { n: 0, w: 0, l: 0, d: 0 }; ob[fam].n++; ob[fam][g.result === 'win' ? 'w' : g.result === 'loss' ? 'l' : 'd']++;
    g.analysis.moves.forEach((m, i) => {
      if (g.color !== (i % 2 === 0 ? 'w' : 'b')) return;
      if (m.cls === 'blunder') r.blunders++;
      if (m.cls === 'mistake') r.mistakes++;
      if (m.cls === 'blunder' || m.cls === 'mistake') r.phase[m.phase]++;
      for (const t of m.tags) {
        r.tags[t] = (r.tags[t] || 0) + 1;
        (r.examples[t] = r.examples[t] || []).push({ id: g.id, ply: i, drop: m.drop, date: g.date });
      }
    });
  }
  r.acc = accN ? Math.round(accSum / accN * 10) / 10 : null;
  for (const t in r.examples) r.examples[t].sort((a, b) => b.date.localeCompare(a.date) || b.drop - a.drop);
  // Priorities: weighted per-game rates. Tactics first at low ratings.
  const W = { hung: 3, allowedMate: 2.5, missedWin: 2, missedMate: 2, pawn: 1, lowTime: 1, plan: 0.6 };
  r.focus = Object.keys(r.tags).map(t => ({ tag: t, count: r.tags[t], perGame: n ? r.tags[t] / n : 0, score: (n ? r.tags[t] / n : 0) * (W[t] || 1) }))
    .sort((a, b) => b.score - a.score);
  return r;
}

export function band(elo) { if (!elo) return null; const lo = Math.max(100, Math.floor(elo / 100) * 100); return { lo, hi: lo + 100 }; }

// Judge one move from a position. evalFn(fen) -> {cp|mate, pv}. Returns classification, tags, better move.
export function evalToWhite(fen, e) {
  const sgn = fen.split(' ')[1] === 'w' ? 1 : -1;
  if (e.mate !== undefined && e.mate !== null) return e.mate === 0 ? -sgn * 10000 : sgn * (e.mate > 0 ? 10000 - Math.abs(e.mate) : -10000 + Math.abs(e.mate));
  return sgn * (e.cp || 0);
}
export async function judgeMove(fenBefore, uci, evalFn, before) {
  const mover = fenBefore.split(' ')[1];
  const c = new Chess(fenBefore);
  const mv = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
  const fenAfter = c.fen();
  const eb = before || await evalFn(fenBefore);
  let ea;
  if (c.isCheckmate()) ea = { mate: 0, pv: [] };
  else if (c.isDraw() || c.isStalemate()) ea = { cp: 0, pv: [] };
  else ea = await evalFn(fenAfter);
  const wb = evalToWhite(fenBefore, eb), wa = evalToWhite(fenAfter, ea);
  const pb = mover === 'w' ? winPct(wb) : 100 - winPct(wb), pa = mover === 'w' ? winPct(wa) : 100 - winPct(wa);
  const best = (eb.pv || [])[0];
  const drop = uci === best ? 0 : Math.max(0, pb - pa);
  const cls = drop >= 30 ? 'blunder' : drop >= 20 ? 'mistake' : drop >= 10 ? 'inaccuracy' : uci === best ? 'best' : 'good';
  const tags = [];
  if (drop >= 20) {
    const m0 = material(fenBefore, mover);
    const actual = material(playLine(fenAfter, ea.pv, 4), mover) - m0;
    const bestGain = material(playLine(fenBefore, eb.pv, 3), mover) - m0;
    if (actual <= -3) tags.push('hung'); else if (actual <= -1) tags.push('pawn');
    if (bestGain >= 3 && bestGain - actual >= 3) tags.push('missedWin');
  }
  const sgnA = mover === 'w' ? 1 : -1;
  if (ea.mate !== undefined && ea.mate !== null && wa * sgnA < -9000) tags.push('allowedMate');
  let betterSan = '';
  if (best && cls !== 'best' && cls !== 'good') { try { betterSan = new Chess(fenBefore).move({ from: best.slice(0, 2), to: best.slice(2, 4), promotion: best[4] || 'q' }).san; } catch {} }
  return { san: mv.san, uci, fenBefore, pvBefore: eb.pv, fenAfter, cls, drop: Math.round(drop * 10) / 10, tags, best, betterSan, wAfter: wa, wBefore: wb, after: ea };
}

// Short, concrete advice for the side to move.
const NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
export function coachTips(fen, me, pv) {
  const c = new Chess(fen); const them = me === 'w' ? 'b' : 'w'; const tips = [];
  const loose = side => {
    const out = [];
    for (const row of c.board()) for (const sq of row) {
      if (!sq || sq.color !== side || sq.type === 'k') continue;
      const att = c.attackers(sq.square, side === 'w' ? 'b' : 'w'), def = c.attackers(sq.square, side);
      if (!att.length) continue;
      const cheapest = Math.min(...att.map(s => VAL[c.get(s).type] || 0));
      if (!def.length || cheapest < VAL[sq.type]) out.push(`${NAMES[sq.type]} on ${sq.square}`);
    }
    return out;
  };
  const mine = loose(me), theirs = loose(them);
  if (mine.length) tips.push(`Danger: your ${mine.join(', ')} ${mine.length > 1 ? 'are' : 'is'} under attack and not safe. Save it or defend it first.`);
  if (theirs.length && c.turn() === me) tips.push(`Look: their ${theirs.join(', ')} can be won. Check if taking is safe.`);
  if (c.inCheck() && c.turn() === me) tips.push('You\'re in check — block, move the king, or capture the checker.');
  const mat = material(fen, me);
  if (mat >= 3) tips.push(`You're up ${mat} points of material. Trade pieces and keep things simple.`);
  else if (mat <= -3) tips.push(`You're down ${-mat} points. Avoid trades and look for active moves and checks.`);
  const home = me === 'w' ? { b1: 'n', g1: 'n', c1: 'b', f1: 'b' } : { b8: 'n', g8: 'n', c8: 'b', f8: 'b' };
  const undeveloped = Object.entries(home).filter(([s, t]) => { const p = c.get(s); return p && p.type === t && p.color === me; }).map(([s, t]) => `${NAMES[t]} on ${s}`);
  const moveNo = +fen.split(' ')[5];
  if (undeveloped.length >= 2 && moveNo <= 20) tips.push(`Develop: your ${undeveloped.join(', ')} ${undeveloped.length > 1 ? 'are' : 'is'} still at home.`);
  const rights = fen.split(' ')[2]; const canCastle = me === 'w' ? /[KQ]/.test(rights) : /[kq]/.test(rights);
  if (canCastle && moveNo >= 6) tips.push('Castle soon to tuck your king away.');
  if (pv && pv.length && c.turn() === me) {
    const t = new Chess(fen); const plan = [];
    for (let i = 0; i < Math.min(pv.length, 5); i++) { try { const m = t.move({ from: pv[i].slice(0, 2), to: pv[i].slice(2, 4), promotion: pv[i][4] || 'q' }); if (i % 2 === 0) plan.push(m.san); } catch { break; } }
    if (plan.length) tips.push(`Engine plan for you: ${plan.join(', then ')}.`);
  }
  if (!tips.length) tips.push('No immediate threats. Improve your worst piece and look for checks, captures and threats.');
  return tips;
}

// A sacrifice: after the move and the engine's best line, the mover is down at least 2 points vs before the move.
export function isSacrifice(fenBefore, fenAfter, pvAfter, mover) {
  const first = pvAfter && pvAfter[0]; if (!first) return false;
  const target = new Chess(fenAfter).get(first.slice(2, 4)); // opponent's best reply must take a real piece
  if (!target || target.color !== mover || VAL[target.type] < 3) return false;
  return material(playLine(fenAfter, pvAfter, 2), mover) - material(fenBefore, mover) <= -2;
}
// For games analysed before brilliant detection: find candidate plies cheaply from stored data.
export function brilliantCandidates(g, moves) {
  const out = [];
  moves.forEach((m, i) => {
    if (g.color !== (i % 2 === 0 ? 'w' : 'b')) return;
    const a = g.analysis.moves[i], nx = g.analysis.moves[i + 1];
    if (!a || !nx || !nx.best || a.drop >= 3) return;
    const p = new Chess(m.after).get(nx.best.slice(2, 4));
    if (p && p.color === g.color && VAL[p.type] >= 3) out.push(i);
  });
  return out;
}
export function brilliantCheck(g, m, i, e) {
  const prevW = i ? g.analysis.moves[i - 1].w : g.analysis.start;
  const me = g.color === 'w';
  const before = me ? winPct(prevW) : 100 - winPct(prevW);
  const wa = g.analysis.moves[i].w; const after = me ? winPct(wa) : 100 - winPct(wa);
  return before < 92 && after >= 40 && e.pv && e.pv.length && isSacrifice(m.before, m.after, e.pv, g.color);
}

// Plain-English reasons for a move (used for engine suggestions).
export function explainMove(fen, uci, pv) {
  if (!uci) return '';
  const c = new Chess(fen); const me = c.turn(); const them = me === 'w' ? 'b' : 'w';
  let mv; try { mv = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); } catch { return ''; }
  if (c.isCheckmate()) return 'It\'s checkmate.';
  const r = [];
  const pre = new Chess(fen);
  if (mv.captured) {
    const defended = c.attackers(mv.to, them).length > 0;
    r.push(defended && VAL[mv.captured] <= VAL[mv.piece] ? `trades for the ${NAMES[mv.captured]}` : `wins the ${NAMES[mv.captured]} on ${mv.to}`);
  }
  if (mv.flags.includes('k') || mv.flags.includes('q')) r.push('castles your king to safety');
  if (mv.promotion) r.push('promotes to a queen');
  if (c.inCheck()) r.push('gives check');
  // Was the moving piece in danger? Then it escapes.
  const wasAtt = pre.attackers(mv.from, them); const wasDef = pre.attackers(mv.from, me);
  if (!mv.captured && wasAtt.length && (!wasDef.length || Math.min(...wasAtt.map(s => VAL[pre.get(s).type])) < VAL[mv.piece]) && mv.piece !== 'p') r.push(`moves your ${NAMES[mv.piece]} out of danger`);
  // New attacks on valuable or loose enemy pieces.
  const hits = [];
  for (const row of c.board()) for (const sq of row) {
    if (!sq || sq.color !== them || sq.type === 'k') continue;
    if (!c.attackers(sq.square, me).includes(mv.to)) continue;
    const loose = !c.attackers(sq.square, them).length;
    const weak = sq.type === 'p' && sq.square === (them === 'b' ? 'f7' : 'f2');
    if ((sq.type !== 'p' && VAL[sq.type] >= VAL[mv.piece]) || loose || weak) hits.push(weak ? `weak ${sq.square} pawn` : `${NAMES[sq.type]} on ${sq.square}`);
  }
  if (hits.length) r.push(`attacks the ${hits.slice(0, 2).join(' and the ')}`);
  // Defends a piece of yours that was hanging.
  const saved = [];
  for (const row of pre.board()) for (const sq of row) {
    if (!sq || sq.color !== me || sq.type === 'k' || sq.square === mv.from) continue;
    const att = pre.attackers(sq.square, them); if (!att.length) continue;
    if (!pre.attackers(sq.square, me).length && c.attackers(sq.square, me).length) saved.push(`${NAMES[sq.type]} on ${sq.square}`);
  }
  if (saved.length) r.push(`defends your ${saved[0]}`);
  const back = me === 'w' ? '1' : '8';
  if (!r.length && 'nb'.includes(mv.piece) && mv.from[1] === back) r.push(`develops your ${NAMES[mv.piece]}`);
  if (!r.length && ['d4', 'e4', 'd5', 'e5', 'c4', 'c5', 'f4', 'f5'].includes(mv.to)) r.push('fights for the center');
  if (!r.length && mv.piece === 'p') r.push('gains space and restricts enemy pieces');
  if (!r.length) r.push(`improves your ${NAMES[mv.piece]}`);
  let s = r.slice(0, 2).join(' and ');
  if (pv && pv.length >= 3) {
    const t = new Chess(fen); let next = '';
    try { for (let i = 0; i < 3; i++) { const m = t.move({ from: pv[i].slice(0, 2), to: pv[i].slice(2, 4), promotion: pv[i][4] || 'q' }); if (i === 2) next = m.san; } } catch {}
    if (next) s += `. Follow-up idea: ${next}`;
  }
  return s.charAt(0).toUpperCase() + s.slice(1) + '.';
}
