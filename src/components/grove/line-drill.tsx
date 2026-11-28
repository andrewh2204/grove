import { useEffect, useMemo, useRef, useState } from "react";
import { checkMove, expectedMove, fenAt, hintAfter, hintFor, isMyTurn, lineChunks, masteryTarget } from "@/lib/grove";
import { recordLineRun } from "@/lib/grove-drill";
import { saveLeaf } from "@/lib/grove-storage";
import { Board, type BoardMark } from "@/components/grove/board";
import { Button } from "@/components/ui/button";

type Line = { id: string; c: "w" | "b"; name: string; moves: string[]; notes?: string[]; idea?: string; custom?: boolean };

/**
 * Walks the player through one opening line. The opponent's replies play themselves;
 * the player finds their own moves, with hints after wrong tries. A finished run is
 * saved as leaf progress (which grows the tree).
 */
export function LineDrill({ line, playerId, progress, allProgress, pace, onExit }: {
  line: Line; playerId: string; progress: any; allProgress: Record<string, any>;
  pace: "fast" | "steady" | "gentle"; onExit: () => void;
}) {
  const chunks = useMemo(() => lineChunks(line, pace), [line, pace]);
  const [chunk, setChunk] = useState(0);
  const end = chunks[chunk]?.to ?? line.moves.length;
  const start = chunk > 0 ? chunks[chunk - 1]!.to : 0; // earlier chunks replay themselves
  const [ply, setPly] = useState(0);
  const [wrong, setWrong] = useState(0); // wrong tries on the current move
  const [slips, setSlips] = useState<Set<number>>(new Set()); // moves that needed more than one try
  const [note, setNote] = useState<string>(line.idea ?? "");
  const [hint, setHint] = useState<{ text: string; highlight: string[] } | null>(null);
  const [flash, setFlash] = useState<BoardMark[]>([]);
  const [result, setResult] = useState<{ message: string; mastered: boolean } | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const saving = useRef(false);

  const fen = fenAt(line, ply);
  const mine = ply < end && isMyTurn(line, ply);
  const last = ply > 0 ? expectedMove(line, ply - 1) : null;

  // Replay earlier chunks instantly, then let the opponent's moves play after a short pause.
  useEffect(() => {
    if (result || ply >= end) return;
    if (ply < start) { setPly(start); return; }
    if (!isMyTurn(line, ply)) {
      const t = setTimeout(() => setPly((p) => p + 1), 550);
      return () => clearTimeout(t);
    }
  }, [ply, start, end, line, result]);

  // Reached the end of this chunk (or the line).
  useEffect(() => {
    if (result || ply < end || saving.current) return;
    if (chunk < chunks.length - 1) {
      setNote("Nice. Next part of the line.");
      const t = setTimeout(() => { setChunk((c) => c + 1); setPly(0); }, 900);
      return () => clearTimeout(t);
    }
    saving.current = true;
    const run = recordLineRun(progress, slips.size, allProgress);
    saveLeaf({ player_id: playerId, line_id: line.id, progress: run.progress, custom_line: line.custom ? line : null })
      .then(() => setResult({ message: run.message, mastered: run.justMastered }))
      .catch((e: unknown) => setSaveError(e instanceof Error ? e.message : "Couldn't save this run."))
      .finally(() => { saving.current = false; });
  }, [ply, end, chunk, chunks.length, result, progress, slips, allProgress, playerId, line]);

  function onMove(from: string, to: string, promotion?: string) {
    const r = checkMove(line, ply, from, to, promotion);
    if (!r.legal) return;
    if (r.correct) {
      const why = line.notes?.[ply];
      setNote(why ? `${r.san}: ${why}` : "");
      setHint(null); setWrong(0); setFlash([]);
      setPly(ply + 1);
      return;
    }
    const tries = wrong + 1;
    setWrong(tries);
    setSlips((s) => new Set(s).add(ply));
    // Gentle pace shows the idea after the first wrong try.
    const level = pace === "gentle" && tries >= hintAfter(pace) ? tries + 1 : tries;
    const h = hintFor(line, ply, level);
    setHint(h);
    setFlash([{ square: to, tone: "bad" }]);
  }

  function again() { setResult(null); setSaveError(null); setChunk(0); setPly(0); setWrong(0); setSlips(new Set()); setHint(null); setFlash([]); setNote(line.idea ?? ""); }

  const target = masteryTarget(pace);
  const marks: BoardMark[] = [...flash, ...(hint?.highlight ?? []).map((sq) => ({ square: sq, tone: "hint" as const }))];
  const myMoves = line.moves.filter((_, i) => isMyTurn(line, i)).length;
  const doneMine = line.moves.slice(0, ply).filter((_, i) => isMyTurn(line, i)).length;

  return <div className="space-y-4">
    <div>
      <p className="text-xs text-muted-foreground">{line.c === "w" ? "You play White" : "You play Black"} · move {Math.min(doneMine + 1, myMoves)} of {myMoves}{chunks.length > 1 ? ` · part ${chunk + 1} of ${chunks.length}` : ""}</p>
      <h2 className="mt-1 break-words text-xl font-medium">{line.name}</h2>
      <p className="mt-1 text-xs text-muted-foreground">{progress?.mastered ? "Grown leaf · keeping it fresh" : `Clean runs: ${progress?.clean ?? 0} of ${target} to grow this leaf`}</p>
    </div>
    <Board fen={fen} orientation={line.c} movable={mine && !result ? line.c : null} onMove={onMove}
      lastMove={last ? { from: last.from, to: last.to } : null} marks={marks} label={`Drill board for ${line.name}`} />
    <div className="min-h-20 rounded-lg bg-card p-4" aria-live="polite">
      {result ? <>
        <p className={`text-lg font-medium ${result.mastered ? "text-primary" : ""}`}>{result.message}</p>
        <p className="mt-1 text-sm text-muted-foreground">{slips.size === 0 ? "Every move first try." : `${slips.size} move${slips.size > 1 ? "s" : ""} needed another try.`}</p>
      </> : saveError ? <p role="alert" className="text-sm text-rust">{saveError}</p>
        : hint ? <p className="text-sm leading-relaxed text-gold">{hint.text}</p>
        : <>
          {note && <p className="text-sm leading-relaxed">{note}</p>}
          <p className={`text-sm ${note ? "mt-2 " : ""}text-muted-foreground`}>{mine ? "Your move." : "Watch the reply..."}</p>
        </>}
    </div>
    <div className="flex gap-3">
      <Button variant="secondary" className="min-h-11 flex-1" onClick={onExit}>Back</Button>
      {(result || saveError) && <Button className="min-h-11 flex-1" onClick={again}>Run it again</Button>}
    </div>
  </div>;
}
