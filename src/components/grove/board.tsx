import { useEffect, useMemo, useState } from "react";
import { Chess, type Square } from "chess.js";

// Grove's own board: original piece shapes, Grove board colours, tap a piece then tap where it goes.
const LIGHT = "#C8D5CD", DARK = "#4D6B5F";
const FILES = "abcdefgh";

// Original piece shapes in a 45x45 box. `line` = stroke only, `dot` = small eye.
const PIECES: Record<string, { d: string; line?: boolean; dot?: boolean }[]> = {
  p: [{ d: "M22.5 9.5a5 5 0 1 1 0 10a5 5 0 1 1 0-10Z" }, { d: "M17.5 21h10l2.5 11h-15Z" }, { d: "M12 36.5q0-4.5 4.5-4.5h12q4.5 0 4.5 4.5v1.5h-21Z" }],
  r: [{ d: "M12 9h4v3h4V9h5v3h4V9h4v7l-3 3H15l-3-3Z" }, { d: "M15.5 19h14l1.5 13h-17Z" }, { d: "M11 36q0-4 4-4h15q4 0 4 4v2H11Z" }],
  b: [{ d: "M22.5 5.5a2.6 2.6 0 1 1 0 5.2a2.6 2.6 0 1 1 0-5.2Z" }, { d: "M22.5 10.5c5 3.5 8 7.5 8 11.5c0 4-3 6.5-8 6.5s-8-2.5-8-6.5c0-4 3-8 8-11.5Z" }, { d: "M24.5 15.5l-4 5", line: true }, { d: "M17 28.5h11l1.5 3.5h-14Z" }, { d: "M11 36q0-4 4-4h15q4 0 4 4v2H11Z" }],
  n: [{ d: "M14 32c0-6 2-10 6-13c-3 0-6 1-8 3c-1.5-2-1.5-4 0-6l5-5c1-3 3-5 5-5l1 3c6 1 11 7 11 15v8Z" }, { d: "", dot: true }, { d: "M11 36q0-4 4-4h15q4 0 4 4v2H11Z" }],
  q: [{ d: "M9 14l4.5 14h18L36 14l-6 7l-3-10l-4.5 9l-4.5-9l-3 10Z" }, { d: "M9 12a2 2 0 1 1 0 4a2 2 0 1 1 0-4ZM18 8.5a2 2 0 1 1 0 4a2 2 0 1 1 0-4ZM27 8.5a2 2 0 1 1 0 4a2 2 0 1 1 0-4ZM36 12a2 2 0 1 1 0 4a2 2 0 1 1 0-4Z" }, { d: "M14 28h17l1 4H13Z" }, { d: "M11 36q0-4 4-4h15q4 0 4 4v2H11Z" }],
  k: [{ d: "M21 4h3v3h3v3h-3v4h-3v-4h-3V7h3Z" }, { d: "M22.5 14c7 0 11 4 11 8c0 3-2 5-4 6H15.5c-2-1-4-3-4-6c0-4 4-8 11-8Z" }, { d: "M15 28h15l1 4H14Z" }, { d: "M11 36q0-4 4-4h15q4 0 4 4v2H11Z" }],
};
const NAMES: Record<string, string> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };

export function Piece({ type, color }: { type: string; color: "w" | "b" }) {
  const fill = color === "w" ? "#F7F4EC" : "#1C2629", stroke = color === "w" ? "#1C2629" : "#E9F1EC";
  return <g strokeLinejoin="round" strokeLinecap="round">
    {PIECES[type]?.map((p, i) => p.dot
      ? <circle key={i} cx={18.5} cy={13.5} r={1.4} fill={stroke} />
      : <path key={i} d={p.d} fill={p.line ? "none" : fill} stroke={stroke} strokeWidth={1.6} />)}
  </g>;
}

export interface BoardMark { square: string; tone: "hint" | "good" | "bad" }

/**
 * fen: position to show. orientation: which side is at the bottom.
 * movable: the colour the player may move, or null for a still board.
 * onMove: called with a legal move; return nothing, the parent decides the next fen.
 */
export function Board({ fen, orientation = "w", movable = null, onMove, lastMove, marks = [], label }: {
  fen: string;
  orientation?: "w" | "b";
  movable?: "w" | "b" | null;
  onMove?: (from: string, to: string, promotion?: string) => void;
  lastMove?: { from: string; to: string } | null;
  marks?: BoardMark[];
  label?: string;
}) {
  const game = useMemo(() => { try { return new Chess(fen); } catch { return new Chess(); } }, [fen]);
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => setSelected(null), [fen]);
  const targets = useMemo(() => selected ? new Set(game.moves({ square: selected as Square, verbose: true }).map((m) => m.to as string)) : new Set<string>(), [game, selected]);
  const canMove = movable && game.turn() === movable;

  function tap(sq: string) {
    if (!canMove) return;
    const piece = game.get(sq as Square);
    if (selected && targets.has(sq)) {
      const mover = game.get(selected as Square);
      const promo = mover?.type === "p" && (sq[1] === "8" || sq[1] === "1") ? "q" : undefined;
      setSelected(null);
      onMove?.(selected, sq, promo);
      return;
    }
    setSelected(piece && piece.color === movable ? (selected === sq ? null : sq) : null);
  }

  const squares = [];
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const file = orientation === "w" ? f : 7 - f, rank = orientation === "w" ? 7 - r : r;
    const sq = FILES[file] + (rank + 1);
    const piece = game.get(sq as Square);
    const dark = (file + rank) % 2 === 0;
    const mark = marks.find((m) => m.square === sq);
    const last = lastMove && (lastMove.from === sq || lastMove.to === sq);
    squares.push(<g key={sq} transform={`translate(${f * 45} ${r * 45})`} onClick={() => tap(sq)} role={canMove ? "button" : undefined}
      aria-label={`${sq}${piece ? `, ${piece.color === "w" ? "white" : "black"} ${NAMES[piece.type]}` : ""}`} className={canMove ? "cursor-pointer" : undefined}>
      <rect width={45} height={45} fill={dark ? DARK : LIGHT} />
      {last && <rect width={45} height={45} fill="#F2C14E" opacity={0.28} />}
      {selected === sq && <rect width={45} height={45} fill="#4FE08A" opacity={0.4} />}
      {mark && <rect x={2} y={2} width={41} height={41} rx={4} fill="none" stroke={mark.tone === "bad" ? "#E07A4F" : mark.tone === "good" ? "#4FE08A" : "#F2C14E"} strokeWidth={3} />}
      {piece && <Piece type={piece.type} color={piece.color} />}
      {targets.has(sq) && (piece
        ? <circle cx={22.5} cy={22.5} r={20} fill="none" stroke="#1C2629" strokeOpacity={0.45} strokeWidth={3} />
        : <circle cx={22.5} cy={22.5} r={6} fill="#1C2629" opacity={0.35} />)}
      {f === 0 && <text x={2.5} y={9} fontSize={7} fill={dark ? LIGHT : DARK}>{rank + 1}</text>}
      {r === 7 && <text x={39} y={43} fontSize={7} fill={dark ? LIGHT : DARK}>{FILES[file]}</text>}
    </g>);
  }
  return <svg viewBox="0 0 360 360" className="block aspect-square w-full touch-manipulation select-none rounded-md" role="img" aria-label={label ?? "Chess board"}>{squares}</svg>;
}
