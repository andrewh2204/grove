import { useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import { adaptBotLevel, botMove, getEngine, judgeMove, nearestBotLevel } from "@/lib/grove";
import { Board } from "@/components/grove/board";
import { Button } from "@/components/ui/button";

const RESULTS_KEY = "grove-bot-results"; // recent results on this device, used to nudge the bot's strength
function readResults(): ("win" | "loss" | "draw")[] { try { return JSON.parse(localStorage.getItem(RESULTS_KEY) || "[]"); } catch { return []; } }
function pushResult(r: "win" | "loss" | "draw") { try { localStorage.setItem(RESULTS_KEY, JSON.stringify([...readResults(), r].slice(-10))); } catch { /* storage may be blocked */ } }

const VERDICT: Record<string, { text: string; tone: string }> = {
  best: { text: "Best move.", tone: "text-primary" },
  good: { text: "Good move.", tone: "text-primary" },
  inaccuracy: { text: "Okay, but there was better.", tone: "text-dry-leaf" },
  mistake: { text: "Mistake.", tone: "text-rust" },
  blunder: { text: "Blunder.", tone: "text-rust" },
};

/**
 * Play on from any position against a bot near the player's level, with a short verdict on
 * every move. The bot gets a little stronger after 3 wins in a row and easier after 3 losses.
 */
export function GrowFromHere({ startFen, me, level, onExit }: { startFen: string; me: "w" | "b"; level: number | null; onExit: () => void }) {
  const [elo] = useState(() => nearestBotLevel(adaptBotLevel(level, readResults())));
  const [fen, setFen] = useState(startFen);
  const [history, setHistory] = useState<string[]>([startFen]);
  const [last, setLast] = useState<{ from: string; to: string } | null>(null);
  const [thinking, setThinking] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; tone: string } | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const game = new Chess(fen);
  const myTurn = game.turn() === me && !over && !thinking;

  function endCheck(f: string) {
    const g = new Chess(f);
    if (!g.isGameOver()) return false;
    let r: "win" | "loss" | "draw" = "draw", text = "Draw.";
    if (g.isCheckmate()) { r = g.turn() === me ? "loss" : "win"; text = r === "win" ? "Checkmate! You win." : "Checkmate. The bot wins this one."; }
    else if (g.isStalemate()) text = "Stalemate: it's a draw.";
    pushResult(r); setOver(text);
    return true;
  }

  async function botTurn(f: string) {
    setThinking(true);
    try {
      const uci = await botMove(f, elo, getEngine());
      if (!alive.current) return;
      const g = new Chess(f); const m = g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || "q" });
      const next = g.fen();
      setFen(next); setHistory((h) => [...h, next]); setLast({ from: m.from, to: m.to });
      endCheck(next);
    } catch { if (alive.current) setFeedback({ text: "The bot couldn't move. Tap Restart to try again.", tone: "text-rust" }); }
    finally { if (alive.current) setThinking(false); }
  }

  // The bot moves first if it's its turn in the starting position.
  useEffect(() => { if (new Chess(startFen).turn() !== me && !endCheck(startFen)) void botTurn(startFen); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function onMove(from: string, to: string, promotion?: string) {
    if (!myTurn) return;
    const before = fen; const g = new Chess(before);
    let m; try { m = g.move({ from, to, promotion: promotion || "q" }); } catch { return; }
    const next = g.fen();
    setFen(next); setHistory((h) => [...h, next]); setLast({ from: m.from, to: m.to }); setFeedback({ text: `${m.san}: checking...`, tone: "text-muted-foreground" });
    // Judge the move while the bot thinks; both share the one engine queue.
    void judgeMove(before, m.from + m.to + (m.promotion || ""), (f) => getEngine().evaluate(f)).then((j) => {
      if (!alive.current) return;
      const v = VERDICT[j.cls] ?? VERDICT.good;
      setFeedback({ text: `${m.san}: ${v.text}${j.betterSan ? ` Better was ${j.betterSan}.` : ""}`, tone: v.tone });
    }).catch(() => setFeedback(null));
    if (!endCheck(next)) void botTurn(next);
  }

  function takeBack() {
    // Undo back to the player's last turn.
    let h = history.slice(0, -1);
    while (h.length > 1 && new Chess(h[h.length - 1]!).turn() !== me) h = h.slice(0, -1);
    if (!h.length) h = [startFen];
    setHistory(h); setFen(h[h.length - 1]!); setLast(null); setOver(null); setFeedback(null);
  }
  function restart() { setHistory([startFen]); setFen(startFen); setLast(null); setOver(null); setFeedback(null); if (new Chess(startFen).turn() !== me) void botTurn(startFen); }

  return <div className="space-y-4">
    <div>
      <p className="truncate text-xs text-muted-foreground">Grow from here · you play {me === "w" ? "White" : "Black"}</p>
      <h2 className="mt-1 text-xl font-medium">Bot at about {elo}</h2>
    </div>
    <Board fen={fen} orientation={me} movable={myTurn ? me : null} onMove={onMove} lastMove={last} label="Play-on board" />
    <div className="h-32 overflow-y-auto rounded-lg bg-card p-4" aria-live="polite">
      {over ? <p className="text-lg font-medium">{over}</p>
        : <>
          {feedback && <p className={`text-sm leading-relaxed ${feedback.tone}`}>{feedback.text}</p>}
          <p className={`text-sm text-muted-foreground ${feedback ? "mt-2" : ""}`}>{thinking ? "The bot is thinking..." : myTurn ? "Your move." : ""}</p>
        </>}
    </div>
    <div className="flex gap-3">
      <Button variant="secondary" className="min-h-11 flex-1" onClick={onExit}>Back</Button>
      <Button variant="secondary" className="min-h-11 flex-1" onClick={takeBack} disabled={thinking || history.length < 2}>Take back</Button>
      <Button variant="secondary" className="min-h-11 flex-1" onClick={restart} disabled={thinking}>Restart</Button>
    </div>
  </div>;
}
