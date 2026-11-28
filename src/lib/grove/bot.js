// A bot that plays like a player of a given rating (about 300–1200):
// mostly decent moves, sometimes a second choice, sometimes a human-style blunder.
import { Chess } from 'chess.js';

export const BOT_LEVELS = [300, 400, 500, 600, 800, 1000, 1200];

export function nearestBotLevel(rating) {
  const r = rating || 350;
  return BOT_LEVELS.reduce((a, b) => (Math.abs(b - r) < Math.abs(a - r) ? b : a));
}

// Returns a UCI move string such as "e2e4".
export async function botMove(fen, elo, engine) {
  const legal = new Chess(fen).moves({ verbose: true });
  const uciOf = (m) => m.from + m.to + (m.promotion || '');
  if (legal.length === 1) return uciOf(legal[0]);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const blunderRate = clamp(0.30 - (elo - 300) * 0.0003, 0.03, 0.30);
  if (Math.random() < blunderRate) return uciOf(legal[Math.floor(Math.random() * legal.length)]);
  const lines = await engine.multi(fen, 4, elo < 500 ? 4 : elo < 800 ? 6 : 8);
  if (!lines.length) return uciOf(legal[0]);
  const topRate = clamp(0.40 + (elo - 300) * 0.0005, 0.40, 0.90);
  if (Math.random() < topRate || lines.length === 1) return lines[0].uci;
  const ok = lines.slice(1).filter((l) => lines[0].cp - l.cp < 400);
  return (ok.length ? ok[Math.floor(Math.random() * ok.length)] : lines[0]).uci;
}
