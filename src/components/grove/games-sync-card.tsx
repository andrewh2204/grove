import { useEffect, useRef, useState } from "react";
import { FileUp, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useGroveDevice } from "./device-provider";
import { readPgnGames, savePgnGames } from "@/lib/grove-incremental-import";
import { loadPlayer } from "@/lib/grove-storage";

function ago(iso: string | null | undefined): string {
  if (!iso) return "never";
  const mins = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs === 1 ? "" : "s"} ago`;
  const days = Math.round(hrs / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

/** Me tab: when games were last pulled, pull now, re-sync everything, or add games from a PGN file. */
export function GamesSyncCard() {
  const { player, games, sync, syncGames } = useGroveDevice();
  const [pgnOpen, setPgnOpen] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => { const t = window.setInterval(() => tick((n) => n + 1), 60_000); return () => window.clearInterval(t); }, []);
  if (!player?.chesscom_username) return null;
  const busy = sync.running !== null;
  const status = sync.running === "full" ? "Re-reading all your games from Chess.com. This can take a minute."
    : sync.running === "new" ? "Checking Chess.com for new games..."
    : sync.error ? sync.error
    : sync.added !== null ? (sync.added === 0 ? "You're up to date." : `Added ${sync.added} new game${sync.added === 1 ? "" : "s"}.`)
    : "New games come in on their own when you open Grove.";
  return <div className="mt-4 rounded-lg border border-border bg-card p-5">
    <div className="flex items-start gap-3">
      <RefreshCw className={`mt-0.5 size-5 shrink-0 text-moss ${busy ? "animate-spin motion-reduce:animate-none" : ""}`} aria-hidden="true" />
      <div className="min-w-0">
        <p className="font-medium">Your games</p>
        <p className="mt-1 text-sm text-muted-foreground">{games.toLocaleString()} games · checked {ago(player.last_import_at)}</p>
        <p role="status" aria-live="polite" className={`mt-2 text-xs leading-relaxed ${sync.error && !busy ? "text-rust" : "text-muted-foreground"}`}>{status}</p>
      </div>
    </div>
    <div className="mt-4 grid grid-cols-2 gap-2">
      <Button variant="secondary" className="min-h-11" disabled={busy} onClick={() => void syncGames(false)}>Check for new games</Button>
      <Button variant="secondary" className="min-h-11" onClick={() => setPgnOpen(true)}><FileUp aria-hidden="true" />Add a PGN</Button>
    </div>
    <Button variant="ghost" className="mt-1 min-h-11 px-0 text-muted-foreground" disabled={busy} onClick={() => void syncGames(true)}>Re-sync all games from Chess.com</Button>
    <PgnDialog open={pgnOpen} onOpenChange={setPgnOpen} defaultName={player.chesscom_username} />
  </div>;
}

function PgnDialog({ open, onOpenChange, defaultName }: { open: boolean; onOpenChange: (o: boolean) => void; defaultName: string }) {
  const [text, setText] = useState("");
  const [names, setNames] = useState(defaultName);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => { if (open) { setResult(null); setNames((n) => n || defaultName); } }, [open, defaultName]);

  async function readFile(f: File | undefined) {
    if (!f) return;
    if (f.size > 20 * 1024 * 1024) { setResult("That file is over 20 MB. Split it into smaller files and add them one at a time."); return; }
    setText(await f.text());
  }
  async function add() {
    setBusy(true); setResult(null);
    try {
      const player = await loadPlayer();
      if (!player) throw new Error("Set up Grove first.");
      const read = readPgnGames(text, names.split(","), player.player_id);
      if (!read.records.length) {
        setResult(read.notYours ? `None of these games had a player named ${names}. Check the name you used in them.` : "Grove couldn't find any games in that text.");
        return;
      }
      const added = await savePgnGames(player, read.records);
      const extra = [read.records.length - added ? `${read.records.length - added} already here` : "", read.notYours ? `${read.notYours} not yours` : "", read.unreadable ? `${read.unreadable} couldn't be read` : ""].filter(Boolean).join(", ");
      setResult(`Added ${added} game${added === 1 ? "" : "s"}.${extra ? ` Skipped: ${extra}.` : ""} The engine reads them in the background.`);
      setText("");
    } catch (e) {
      setResult(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally { setBusy(false); }
  }
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="w-[calc(100%-32px)] rounded-lg [&>button]:flex [&>button]:min-h-11 [&>button]:min-w-11 [&>button]:items-center [&>button]:justify-center">
      <DialogTitle>Add games from a PGN</DialogTitle>
      <DialogDescription className="leading-relaxed">Games from Lichess, over-the-board play or anywhere else. Grove keeps the ones you played and skips any it already has.</DialogDescription>
      <input ref={file} type="file" accept=".pgn,.txt,application/x-chess-pgn,text/plain" className="sr-only" onChange={(e) => void readFile(e.target.files?.[0])} />
      <Button variant="secondary" className="min-h-11 w-full" onClick={() => file.current?.click()}><FileUp aria-hidden="true" />Choose a .pgn file</Button>
      <label className="text-sm text-muted-foreground" htmlFor="pgn-text">Or paste the PGN</label>
      <textarea id="pgn-text" value={text} onChange={(e) => setText(e.target.value)} rows={5} spellCheck={false}
        className="w-full rounded-md border border-border bg-background p-3 font-mono text-xs" placeholder={'[White "you"]\n[Black "them"]\n\n1. e4 e5 ...'} />
      <label className="text-sm text-muted-foreground" htmlFor="pgn-names">Your name in these games</label>
      <input id="pgn-names" value={names} onChange={(e) => setNames(e.target.value)} autoCapitalize="off" autoCorrect="off"
        className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-sm" />
      <p className="-mt-1 text-xs text-muted-foreground">Separate more than one with commas, like your Chess.com and Lichess names.</p>
      {result && <p role="status" className="text-sm">{result}</p>}
      <Button className="min-h-11 w-full" disabled={busy || !text.trim() || !names.trim()} onClick={() => void add()}>{busy ? "Adding..." : "Add games"}</Button>
    </DialogContent>
  </Dialog>;
}
