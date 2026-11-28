import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ChevronRight, Leaf } from "lucide-react";
import { useGroveDevice } from "@/components/grove/device-provider";
import { EmptyPage } from "@/components/grove/empty-page";
import { LineDrill } from "@/components/grove/line-drill";
import { WeedDrill } from "@/components/grove/weed-drill";
import { Button } from "@/components/ui/button";
import { grovePageHead } from "@/lib/grove-page-head";
import { loadGames, loadLeaves, loadWeedsPulled, subscribeDeviceChanges, type GameRecord, type LeafRecord, type WeedPulledRecord } from "@/lib/grove-storage";
import { paceFrom, trainingHistory, trainingLists, weedInfo, weedPositions, type TrainLine } from "@/lib/grove-train";

// ?line=<line id> opens an opening drill, ?weed=<tag> opens weed pulling. No params = the Train list.
export const Route = createFileRoute("/train")({
  head: () => grovePageHead("Train", "Practice chess openings and strengthen your skills with Grove."),
  validateSearch: (s: Record<string, unknown>): { line?: string; weed?: string; game?: string; ply?: number; view?: "history" } => ({
    line: typeof s.line === "string" ? s.line : undefined,
    weed: typeof s.weed === "string" ? s.weed : undefined,
    game: typeof s.game === "string" ? s.game : undefined,
    ply: typeof s.ply === "number" ? s.ply : typeof s.ply === "string" && s.ply !== "" ? Number(s.ply) : undefined,
    view: s.view === "history" ? "history" : undefined,
  }),
  component: Train,
});

/** Saved line progress, games and treated diseases for this player, kept fresh after every save.
 * Each read is separate, so one failing store never leaves the page stuck loading. */
function useTrainData(playerId: string | undefined) {
  const [data, setData] = useState<{ leaves: LeafRecord[]; games: GameRecord[]; pulled: WeedPulledRecord[]; error: string | null } | null>(null);
  const load = useCallback(async () => {
    if (!playerId) return;
    const safe = async <T,>(read: () => Promise<T[]>, what: string): Promise<[T[], string | null]> => {
      try { return [await read(), null]; } catch (e) { console.error(`Grove: couldn't read ${what}`, e); return [[], `Couldn't read your ${what} on this device.`]; }
    };
    const [[leaves, e1], [games, e2], [pulled, e3]] = await Promise.all([
      safe(() => loadLeaves(playerId), "line progress"), safe(() => loadGames(playerId), "games"), safe(() => loadWeedsPulled(playerId), "treated diseases"),
    ]);
    setData({ leaves, games, pulled, error: e1 ?? e2 ?? e3 });
  }, [playerId]);
  useEffect(() => { void load(); return subscribeDeviceChanges(() => { void load(); }); }, [load]);
  return { data, reload: load };
}

function Train() {
  const { line: lineId, weed: weedTag, game: gameId, ply: gamePly, view } = Route.useSearch();
  const navigate = useNavigate();
  const { player, tree } = useGroveDevice();
  const { data, reload } = useTrainData(player?.player_id);
  const [slow, setSlow] = useState(false);
  useEffect(() => { if (data) return; const t = window.setTimeout(() => setSlow(true), 6000); return () => window.clearTimeout(t); }, [data]);
  const [allBranches, setAllBranches] = useState(false);
  const progress = useMemo(() => Object.fromEntries((data?.leaves ?? []).map((l) => [l.line_id, l.progress])), [data]);
  const pace = useMemo(() => paceFrom(data?.leaves ?? []), [data]);
  const back = () => void navigate({ to: "/train", search: {} });

  if (!tree || !player) return <EmptyPage title="Train" subtitle="A little practice. Stronger roots." empty="Your lines appear once your games are read." icon={Leaf} />;
  if (!data) return <section className="space-y-4">
    <EmptyPage title="Train" subtitle="A little practice. Stronger roots." empty="Getting your lines ready..." icon={Leaf} />
    {slow && <div className="space-y-3 text-center"><p className="text-sm text-muted-foreground">This is taking longer than it should. Closing other Grove tabs can help.</p><Button variant="secondary" className="min-h-11" onClick={() => void reload()}>Try again</Button></div>}
  </section>;

  // ---- An opening drill ----
  if (lineId) {
    const line = (tree.lines as Record<string, any>)[lineId];
    if (!line?.moves?.length) return <Missing what="That line isn't on your tree." onBack={back} />;
    return <section className="pt-5"><LineDrill key={lineId} line={line} playerId={player.player_id} progress={progress[lineId] ?? null} allProgress={progress} pace={pace} onExit={back} /></section>;
  }

  // ---- Pulling a weed ----
  if (weedTag && gameId && gamePly !== undefined) {
    // Revisiting one position from History, even if it was already pulled.
    const positions = weedPositions([{ id: gameId, ply: gamePly }], data.games, player.chesscom_username ?? "", []);
    return <section className="pt-5"><WeedDrill key={`${gameId}|${gamePly}`} weed={{ tag: weedTag, ...weedInfo(weedTag) }} positions={positions} playerId={player.player_id} onExit={() => void navigate({ to: "/train", search: { view: "history" } })} /></section>;
  }
  if (weedTag) {
    const weed = tree.weeds.find((w) => w.tag === weedTag) as (typeof tree.weeds[number] & { examples?: { id: string; ply: number }[] }) | undefined;
    if (!weed) return <Missing what="That disease is already treated." onBack={back} />;
    const positions = weedPositions(weed.examples ?? [], data.games, player.chesscom_username ?? "", data.pulled);
    return <section className="pt-5"><WeedDrill key={weedTag} weed={weed} positions={positions} playerId={player.player_id} onExit={back} /></section>;
  }

  // ---- The Train list ----
  const lists = trainingLists(tree, progress);
  const first = lists.refresh[0] ?? lists.grow[0]?.lines[0];
  const open = (id: string) => void navigate({ to: "/train", search: { line: id } });
  const weeds = tree.weeds.slice(0, 3);
  return <section className="pb-6">
    <div className="border-b border-border pb-5 pt-5">
      <h1 className="text-[32px] font-medium leading-tight">Train</h1>
      <p className="mt-2 text-sm text-muted-foreground">A little practice. Stronger roots.</p>
      <div className="mt-4 grid grid-cols-2 gap-1 rounded-lg bg-card p-1" role="tablist">
        {(["practice", "history"] as const).map((t) => {
          const on = (view === "history") === (t === "history");
          return <button key={t} role="tab" aria-selected={on} className={`min-h-11 rounded-md text-sm ${on ? "bg-background text-foreground" : "text-muted-foreground"}`}
            onClick={() => void navigate({ to: "/train", search: t === "history" ? { view: "history" } : {} })}>{t === "practice" ? "Practice" : "History"}</button>;
        })}
      </div>
    </div>
    {data.error && <p role="alert" className="mt-3 text-xs text-rust">{data.error}</p>}
    {view === "history" ? <HistoryList items={trainingHistory(data.leaves, data.pulled, data.games, tree.lines as never)} onOpen={(search) => void navigate({ to: "/train", search })} /> : <>
    <p className="mt-4 text-xs text-muted-foreground">Pace: {pace === "fast" ? "quick (2 clean runs grow a leaf)" : pace === "gentle" ? "gentle (shorter pieces, earlier hints)" : "steady (3 clean runs grow a leaf)"}</p>
    {first && <div className="mt-5 rounded-lg bg-card p-5">
      <p className="text-xs text-muted-foreground">Up next</p>
      <p className="mt-1 break-words text-lg font-medium">{first.name}</p>
      <p className="mt-1 text-sm text-muted-foreground">{first.known ? "You already play this. One clean run confirms it." : first.status === "dry" ? "A grown leaf due for a quick review." : `A bud on ${first.branch}. Learn it move by move.`}</p>
      <Button className="mt-4 min-h-11 w-full" onClick={() => open(first.id)}>Start</Button>
    </div>}
    {lists.refresh.length > 0 && <Group title="Keep fresh" sub="Dry leaves and lines you already know">{lists.refresh.map((l) => <Row key={l.id} l={l} onOpen={open} />)}</Group>}
    {weeds.length > 0 && <Group title="Treat diseases" sub="Mistakes that keep coming back in your games">
      {weeds.map((w) => <button key={w.tag} className="flex min-h-14 w-full items-center justify-between gap-3 border-b border-border py-3 text-left last:border-0" onClick={() => void navigate({ to: "/train", search: { weed: w.tag } })}>
        <span><span className="block text-sm">{w.name}</span><span className="block text-xs text-rust">{w.count} times in your games</span></span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>)}
    </Group>}
    {(allBranches ? lists.grow : lists.grow.slice(0, 3)).map((g) => <Group key={g.branch} title={g.branch} sub="Buds ready to learn">{g.lines.map((l) => <Row key={l.id} l={l} onOpen={open} />)}</Group>)}
    {lists.grow.length > 3 && <Button variant="ghost" className="mt-3 min-h-11 w-full text-muted-foreground" onClick={() => setAllBranches((v) => !v)}>{allBranches ? "Show fewer branches" : `Show ${lists.grow.length - 3} more branches`}</Button>}
    {lists.grown.length > 0 && <Group title="Grown leaves" sub="Mastered lines, resting until their next review">{lists.grown.map((l) => <Row key={l.id} l={l} onOpen={open} />)}</Group>}
    {lists.waiting > 0 && <p className="mt-6 text-xs text-muted-foreground">{lists.waiting} more {lists.waiting === 1 ? "line opens" : "lines open"} as you grow the ones before them.</p>}
    </>}
  </section>;
}

/** Everything practised, newest first, grouped by day. Tap one to do it again. */
function HistoryList({ items, onOpen }: { items: ReturnType<typeof trainingHistory>; onOpen: (search: ReturnType<typeof trainingHistory>[number]["search"]) => void }) {
  if (!items.length) return <p className="mt-8 text-sm text-muted-foreground">Nothing here yet. Your drills and treated diseases show up here so you can go over them again.</p>;
  const days: { day: string; list: typeof items }[] = [];
  for (const it of items) {
    const day = new Date(it.at).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
    const last = days[days.length - 1];
    if (last?.day === day) last.list.push(it); else days.push({ day, list: [it] });
  }
  return <div>{days.map((d) => <div key={d.day} className="mt-6">
    <h2 className="text-xs text-muted-foreground">{d.day}</h2>
    {d.list.map((it, i) => <button key={i} disabled={!Object.keys(it.search).length} className="flex min-h-14 w-full items-center justify-between gap-3 border-b border-border py-3 text-left last:border-0"
      onClick={() => onOpen(it.search)}>
      <span className="min-w-0"><span className="block break-words text-sm">{it.kind === "weed" ? `Disease: ${it.title}` : it.title}</span>
        <span className={`block text-xs ${it.good ? "text-primary" : "text-muted-foreground"}`}>{it.detail} · {new Date(it.at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</span></span>
      <span className="shrink-0 text-xs text-muted-foreground">Again</span>
    </button>)}
  </div>)}</div>;
}

function Group({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return <div className="mt-7">
    <h2 className="break-words text-base font-medium">{title}</h2>
    <p className="text-xs text-muted-foreground">{sub}</p>
    <div className="mt-2">{children}</div>
  </div>;
}

function Row({ l, onOpen }: { l: TrainLine; onOpen: (id: string) => void }) {
  const label = l.known ? "Known · confirm it" : l.status === "dry" ? "Due for review" : l.status === "leaf" ? (l.due ? `Next review ${new Date(l.due).toLocaleDateString(undefined, { month: "short", day: "numeric" })}` : "Grown") : l.clean ? `${l.clean} clean run${l.clean > 1 ? "s" : ""} so far` : "Not started";
  const tone = l.status === "dry" ? "text-dry-leaf" : l.status === "leaf" ? "text-primary" : "text-muted-foreground";
  return <button className="flex min-h-14 w-full items-center justify-between gap-3 border-b border-border py-3 text-left last:border-0" onClick={() => onOpen(l.id)}>
    <span className="min-w-0"><span className="block break-words text-sm">{l.name}</span><span className={`block text-xs ${tone}`}>{label}</span></span>
    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
  </button>;
}

function Missing({ what, onBack }: { what: string; onBack: () => void }) {
  return <section className="space-y-4 pt-8"><p className="text-sm text-muted-foreground">{what}</p><Button variant="secondary" className="min-h-11" onClick={onBack}>Back to Train</Button></section>;
}
