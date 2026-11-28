import { useState } from "react";
import { Chess } from "chess.js";
import { explainMove, getEngine, judgeMove } from "@/lib/grove";
import { saveWeedPulled } from "@/lib/grove-storage";
import { describeRefutation, type WeedPosition } from "@/lib/grove-train";
import { Board, type BoardMark } from "@/components/grove/board";
import { Button } from "@/components/ui/button";

const sanOf = (fen: string, uci: string | null) => {
  if (!uci) return "";
  try { return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || "q" }).san; } catch { return uci; }
};

/**
 * Pull a weed: replay positions from the player's own games where this mistake happened
 * and find a better move. Any move Stockfish rates as good counts, not only the top one.
 */
export function WeedDrill({ weed, positions, playerId, onExit }: {
  weed: { tag: string; name: string; tip: string };
  positions: WeedPosition[]; playerId: string; onExit: () => void;
}) {
  const [i, setI] = useState(0);
  const [tries, setTries] = useState(0);
  const [state, setState] = useState<"think" | "checking" | "solved" | "shown">("think");
  const [text, setText] = useState("");
  const [marks, setMarks] = useState<BoardMark[]>([]);
  const [shownFen, setShownFen] = useState<string | null>(null);
  const [pulled, setPulled] = useState(0);
  const pos = positions[i];

  if (!pos) return <div className="space-y-4">
    <h2 className="text-xl font-medium">{weed.name}</h2>
    <div className="rounded-lg bg-card p-4" aria-live="polite">
      <p className="text-lg font-medium">{positions.length ? `All done: ${pulled} of ${positions.length} treated.` : "No positions left to treat here."}</p>
      <p className="mt-1 text-sm text-muted-foreground">{weed.tip}</p>
    </div>
    <Button className="min-h-11 w-full" onClick={onExit}>Back to Train</Button>
  </div>;

  const best = pos.best ? sanOf(pos.fen, pos.best) : "";
  const why = pos.best ? explainMove(pos.fen, pos.best) : "";
  // What actually went wrong in the game: the opponent's punishing line after the move you played.
  const gameRefute = describeRefutation(pos.after, pos.refute);
  const lostMark: BoardMark[] = gameRefute && state === "think" && !marks.length ? [{ square: gameRefute.square, tone: "bad" }] : [];

  async function finish(solved: boolean) {
    try { await saveWeedPulled({ player_id: playerId, game_id: pos!.gameId, ply: pos!.ply, solved, at: new Date().toISOString() }); } catch { /* progress still shows; it saves next time */ }
    if (solved) setPulled((n) => n + 1);
  }

  async function onMove(from: string, to: string, promotion?: string) {
    if (state !== "think") return;
    const uci = from + to + (promotion ?? "");
    let after = pos!.fen;
    try { const c = new Chess(pos!.fen); c.move({ from, to, promotion: promotion || "q" }); after = c.fen(); } catch { return; }
    setShownFen(after);
    setState("checking"); setText("Checking your move...");
    let good = uci === pos!.best || (!!pos!.best && uci === pos!.best.slice(0, 4));
    let verdict = "";
    let lost: string | null = null;
    if (!good) {
      try {
        const j = await judgeMove(pos!.fen, uci, (fen) => getEngine().evaluate(fen));
        good = j.cls === "best" || j.cls === "good";
        // Say exactly what goes wrong after their move, not just a label.
        const r = describeRefutation(after, j.after?.pv);
        if (r) { verdict = `${j.san} doesn't fix it. ${r.text}`; lost = r.square; }
        else verdict = j.tags.includes("allowedMate") ? `${j.san} allows a mating attack.` : `${j.san} still lets the position slip.`;
      } catch { verdict = "Couldn't check that move. Try again."; }
    }
    if (good) {
      setState("solved"); setMarks([{ square: to, tone: "good" }]);
      setText(`Yes! ${uci === pos!.best ? `${best} is the best move.` : `That works. The top move was ${best}.`}${why ? ` ${why}` : ""}`);
      void finish(true);
      return;
    }
    const n = tries + 1; setTries(n);
    if (n >= 2) {
      setState("shown"); setShownFen(null);
      // Green boxes: the better move, from and to.
      setMarks(pos!.best ? [{ square: pos!.best.slice(0, 2), tone: "good" }, { square: pos!.best.slice(2, 4), tone: "good" }] : []);
      setText(`${verdict} A better move was ${best} (green squares).${why ? ` ${why}` : ""}`);
      void finish(false);
    } else {
      setState("think"); setShownFen(null); setMarks(lost ? [{ square: lost, tone: "bad" }] : [{ square: to, tone: "bad" }]);
      setText(`${verdict} Try again.`);
    }
  }

  function next() { setI(i + 1); setTries(0); setState("think"); setText(""); setMarks([]); setShownFen(null); }

  return <div className="space-y-4">
    <div>
      <p className="truncate text-xs text-muted-foreground">Treat a disease · position {i + 1} of {positions.length}</p>
      <h2 className="mt-1 truncate text-xl font-medium">{weed.name}</h2>
      <p className="mt-1 truncate text-xs text-muted-foreground">vs {pos.opponent}{pos.date ? ` · ${pos.date}` : ""} · move {pos.moveNumber}</p>
    </div>
    <Board fen={shownFen ?? pos.fen} orientation={pos.color} movable={state === "think" ? pos.color : null} onMove={(f, t, p) => void onMove(f, t, p)} marks={[...lostMark, ...marks]} label="Disease position" />
    <div className="h-36 overflow-y-auto rounded-lg bg-card p-4" aria-live="polite">
      <p className={`text-sm leading-relaxed ${state === "solved" ? "text-primary" : state === "shown" ? "text-gold" : ""}`}>{text || <>In the game you played <b>{pos.played}</b>. {gameRefute ? gameRefute.text : "It cost you."} Find a move that keeps everything safe.</>}</p>
    </div>
    <div className="flex gap-3">
      <Button variant="secondary" className="min-h-11 flex-1" onClick={onExit}>Back</Button>
      {(state === "solved" || state === "shown") && <Button className="min-h-11 flex-1" onClick={next}>{i + 1 < positions.length ? "Next position" : "Finish"}</Button>}
    </div>
  </div>;
}
