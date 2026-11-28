import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ChevronRight, Swords } from "lucide-react";
import { Chess } from "chess.js";
import { parseGame } from "@/lib/grove";
import { useGroveDevice } from "@/components/grove/device-provider";
import { EmptyPage } from "@/components/grove/empty-page";
import { GameReview } from "@/components/grove/game-review";
import { GrowFromHere } from "@/components/grove/grow-from-here";
import { Button } from "@/components/ui/button";
import { grovePageHead } from "@/lib/grove-page-head";
import { loadGames, subscribeDeviceChanges, type GameRecord } from "@/lib/grove-storage";

// ?id=<game> opens a review; adding &ply=<n>&play=1 plays on from that position against the bot.
export const Route = createFileRoute("/games")({
  head: () => grovePageHead("Games", "Your chess games and game reviews in Grove."),
  validateSearch: (s: Record<string, unknown>): { id?: string; ply?: number; play?: number } => ({
    id: typeof s.id === "string" ? s.id : undefined,
    ply: typeof s.ply === "number" ? s.ply : typeof s.ply === "string" && s.ply !== "" ? Number(s.ply) : undefined,
    play: s.play ? 1 : undefined,
  }),
  component: Games,
});

const parsed = new Map<string, any>(); // a game's PGN never changes, so parse it once
function gameOf(r: GameRecord, username: string) {
  const key = `${username}|${r.id}`;
  if (!parsed.has(key)) { try { parsed.set(key, parseGame(r.pgn, username)); } catch { parsed.set(key, null); } }
  const g = parsed.get(key);
  return g ? { ...g, analysis: r.analysis } : null;
}
const sanOf = (fen: string, uci: string) => { try { return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || "q" }).san; } catch { return uci; } };

function Games() {
  const { id, ply, play } = Route.useSearch();
  const navigate = useNavigate();
  const { player, tree } = useGroveDevice();
  const [records, setRecords] = useState<GameRecord[] | null>(null);
  const [shown, setShown] = useState(30);
  const load = useCallback(async () => { if (player?.player_id) setRecords(await loadGames(player.player_id)); }, [player?.player_id]);
  useEffect(() => { void load(); return subscribeDeviceChanges(() => { void load(); }); }, [load]);
  const username = player?.chesscom_username ?? "";
  const sorted = useMemo(() => [...(records ?? [])].sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`)), [records]);

  if (!records) return <EmptyPage title="Games" subtitle="Every game is a seed." empty="Opening your games..." icon={Swords} />;
  if (!records.length) return <EmptyPage title="Games" subtitle="Every game is a seed." empty="No games yet. Play a few on Chess.com and they'll arrive here." icon={Swords} />;

  if (id) {
    const rec = records.find((r) => r.id === id);
    const g = rec && gameOf(rec, username);
    if (!g) return <section className="space-y-4 pt-8"><p className="text-sm text-muted-foreground">That game isn't on this device.</p><Button variant="secondary" className="min-h-11" onClick={() => void navigate({ to: "/games", search: {} })}>Back to Games</Button></section>;
    const toReview = () => void navigate({ to: "/games", search: { id } });
    if (play) {
      const p = Math.max(0, Math.min(g.moves.length, ply ?? 0));
      const fen = p === 0 ? g.moves[0]?.before : g.moves[p - 1].after;
      return <section className="pt-5"><GrowFromHere key={`${id}|${p}`} startFen={fen} me={g.color === "b" ? "b" : "w"} level={tree?.level ?? null} onExit={toReview} /></section>;
    }
    return <section className="pt-5"><GameReview key={id} game={g} startPly={ply} sanOf={sanOf}
      onBack={() => void navigate({ to: "/games", search: {} })}
      onGrow={(p) => void navigate({ to: "/games", search: { id, ply: p, play: 1 } })} /></section>;
  }

  return <section className="pb-6">
    <div className="border-b border-border pb-7 pt-5">
      <h1 className="text-[32px] font-medium leading-tight">Games</h1>
      <p className="mt-2 text-sm text-muted-foreground">Every game is a seed. Tap one to see where it turned.</p>
    </div>
    <ul className="mt-2">
      {sorted.slice(0, shown).map((r) => {
        const g = gameOf(r, username); if (!g) return null;
        const a = r.analysis as any;
        const tone = g.result === "win" ? "bg-primary" : g.result === "loss" ? "bg-rust" : "bg-muted-foreground";
        return <li key={r.id}><button className="flex min-h-16 w-full items-center gap-3 border-b border-border py-3 text-left" onClick={() => void navigate({ to: "/games", search: { id: r.id } })}>
          <span className={`size-2.5 shrink-0 rounded-full ${tone}`} aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block break-words text-sm">vs {g.color === "w" ? g.black : g.white} <span className="text-muted-foreground">· {g.result === "win" ? "Won" : g.result === "loss" ? "Lost" : "Draw"}</span>{a?.br?.length ? <span className="text-gold"> · ★ brilliant</span> : null}</span>
            <span className="block truncate text-xs text-muted-foreground">{g.date} · {g.tclass} · {g.opening}{a?.acc != null ? ` · ${Math.round(a.acc)}%` : ""}</span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </button></li>;
      })}
    </ul>
    {sorted.length > shown && <Button variant="secondary" className="mt-4 min-h-11 w-full" onClick={() => setShown((n) => n + 30)}>Show more games</Button>}
  </section>;
}
