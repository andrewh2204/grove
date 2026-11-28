import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { explainMove, TAGS } from "@/lib/grove";
import { Board, type BoardMark } from "@/components/grove/board";
import { Button } from "@/components/ui/button";

const CLS: Record<string, { label: string; tone: string }> = {
  blunder: { label: "Blunder", tone: "text-rust" },
  mistake: { label: "Mistake", tone: "text-rust" },
  inaccuracy: { label: "Inaccuracy", tone: "text-dry-leaf" },
  best: { label: "Best", tone: "text-primary" },
  good: { label: "Good", tone: "text-muted-foreground" },
};
const uciSan = (fen: string, uci: string | null | undefined, sanOf: (fen: string, uci: string) => string) => (uci ? sanOf(fen, uci) : "");

/**
 * Step through one of the player's games with Grove's analysis: what each move was worth,
 * the better idea when a move slipped, and stars for brilliant moves.
 * "Grow from here" hands the current position to a level-matched bot.
 */
export function GameReview({ game, startPly, sanOf, onBack, onGrow }: {
  game: any; startPly?: number;
  sanOf: (fen: string, uci: string) => string;
  onBack: () => void;
  onGrow: (ply: number) => void;
}) {
  const n = game.moves.length;
  const a = game.analysis;
  const firstSlip = a?.firstBig >= 0 ? a.firstBig + 1 : n;
  const [ply, setPly] = useState(Math.min(startPly ?? firstSlip, n)); // ply = moves played so far
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "ArrowLeft") setPly((p) => Math.max(0, p - 1)); if (e.key === "ArrowRight") setPly((p) => Math.min(n, p + 1)); };
    window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key);
  }, [n]);

  const fen = ply === 0 ? game.moves[0]?.before : game.moves[ply - 1].after;
  const last = ply > 0 ? game.moves[ply - 1] : null;
  const info = ply > 0 ? a?.moves?.[ply - 1] : null;
  const mine = ply > 0 && ((ply - 1) % 2 === 0 ? "w" : "b") === game.color;
  const brilliant = mine && a?.br?.includes(ply - 1);
  const before = last?.before as string | undefined;
  const better = info && before && (info.cls === "blunder" || info.cls === "mistake" || info.cls === "inaccuracy") ? uciSan(before, info.best, sanOf) : "";
  const marks: BoardMark[] = last && info && mine && (info.cls === "blunder" || info.cls === "mistake") ? [{ square: last.to, tone: "bad" }] : brilliant && last ? [{ square: last.to, tone: "good" }] : [];

  return <div className="space-y-4">
    <div>
      <p className="truncate text-xs text-muted-foreground">{game.color === "w" ? "You had White" : "You had Black"} · {game.result === "win" ? "won" : game.result === "loss" ? "lost" : game.result}{a?.acc != null ? ` · accuracy ${Math.round(a.acc)}%` : ""}</p>
      <h2 className="mt-1 truncate text-xl font-medium">vs {game.color === "w" ? game.black : game.white}</h2>
      <p className="mt-1 truncate text-xs text-muted-foreground">{game.date} · {game.opening}</p>
    </div>
    <Board fen={fen} orientation={game.color === "b" ? "b" : "w"} lastMove={last ? { from: last.from, to: last.to } : null} marks={marks} label={`Position after move ${Math.ceil(ply / 2)}`} />
    <div className="flex items-center gap-2">
      <Button variant="secondary" size="icon" className="size-11" aria-label="Previous move" onClick={() => setPly(Math.max(0, ply - 1))} disabled={ply === 0}><ChevronLeft /></Button>
      <input type="range" min={0} max={n} value={ply} onChange={(e) => setPly(+e.target.value)} className="h-11 flex-1 accent-[var(--moss)]" aria-label="Move slider" />
      <Button variant="secondary" size="icon" className="size-11" aria-label="Next move" onClick={() => setPly(Math.min(n, ply + 1))} disabled={ply === n}><ChevronRight /></Button>
    </div>
    <div className="h-40 overflow-y-auto rounded-lg bg-card p-4" aria-live="polite">
      {!last ? <p className="text-sm text-muted-foreground">Start of the game. Use the arrows to step through.</p> : <>
        <p className="text-sm"><span className="font-medium">{Math.ceil(ply / 2)}{(ply - 1) % 2 === 0 ? "." : "..."} {last.san}</span>
          {info && <span className={`ml-2 ${brilliant ? "text-gold" : CLS[info.cls]?.tone ?? ""}`}>{brilliant ? "Brilliant! A new star in your sky" : CLS[info.cls]?.label}</span>}
          {!mine && <span className="ml-2 text-xs text-muted-foreground">opponent</span>}
        </p>
        {mine && better && <p className="mt-2 text-sm leading-relaxed">Better was <span className="font-medium">{better}</span>. {explainMove(before!, info.best)}</p>}
        {mine && info?.tags?.length > 0 && <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{info.tags.map((t: string) => (TAGS as any)[t]?.tip).filter(Boolean)[0]}</p>}
        {!a && <p className="mt-2 text-xs text-muted-foreground">This game hasn't been read yet, so there's no analysis.</p>}
      </>}
    </div>
    <div className="flex gap-3">
      <Button variant="secondary" className="min-h-11 flex-1" onClick={onBack}>Back</Button>
      <Button className="min-h-11 flex-1" onClick={() => onGrow(ply)} disabled={!fen}>Grow from here</Button>
    </div>
  </div>;
}
