import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { TAGS } from "@/lib/grove";
import { Button } from "@/components/ui/button";
import { useGroveDevice } from "./device-provider";
import { loadGames, subscribeDeviceChanges, type GameRecord } from "@/lib/grove-storage";
import { playerStats, scorePct, winPct, type Stats, type Tally, type TimeClass } from "@/lib/grove-stats";

const CLASS_LABEL: Record<string, string> = { all: "All", rapid: "Rapid", blitz: "Blitz", bullet: "Bullet", daily: "Daily" };
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const fmtDate = (d: string | null) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "");

/** Stats page under Me: everything worked out from the games saved on this device. */
export function StatsView() {
  const navigate = useNavigate();
  const { player } = useGroveDevice();
  const [games, setGames] = useState<GameRecord[] | null>(null);
  const [tclass, setTclass] = useState<TimeClass>("all");
  const load = useCallback(async () => { if (player?.player_id) setGames(await loadGames(player.player_id)); }, [player?.player_id]);
  useEffect(() => { void load(); return subscribeDeviceChanges(() => { void load(); }); }, [load]);
  const s = useMemo(() => (games ? playerStats(games, tclass) : null), [games, tclass]);
  const classes = useMemo(() => (games ? playerStats(games).timeClasses.filter((c) => c.tclass in CLASS_LABEL) : []), [games]);

  return <section className="pb-10 pt-5">
    <Button variant="ghost" className="min-h-11 px-0 text-muted-foreground" onClick={() => void navigate({ to: "/me" })}><ChevronLeft aria-hidden="true" />Back</Button>
    <h1 className="mt-2 text-[32px] font-medium leading-tight">Stats</h1>
    {!s ? <p className="mt-4 text-sm text-muted-foreground">Adding up your games...</p> : !s.games && tclass === "all" ? <p className="mt-4 text-sm text-muted-foreground">Import some games and your stats show up here.</p> : <>
      {classes.length > 1 && <div className="-mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]" role="group" aria-label="Time control">
        {(["all", ...classes.map((c) => c.tclass)] as TimeClass[]).map((c) => <button key={c} aria-pressed={tclass === c} onClick={() => setTclass(c)}
          className={`min-h-11 shrink-0 rounded-full border px-4 text-sm ${tclass === c ? "border-moss bg-card text-foreground" : "border-border text-muted-foreground"}`}>{CLASS_LABEL[c]}</button>)}
      </div>}
      <Body s={s} />
    </>}
  </section>;
}

function Body({ s }: { s: Stats }) {
  const r = s.rating, m = s.moves;
  const perGame = (x: number) => (s.analysed ? (x / s.analysed).toFixed(1) : "—");
  const tagRows = Object.entries(s.tags).filter(([t]) => t in TAGS).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const mistakesTotal = s.phase.opening + s.phase.middlegame + s.phase.endgame;
  return <>
    <p className="mt-3 text-xs text-muted-foreground">{s.games.toLocaleString()} games · {s.analysed.toLocaleString()} read by the engine{r.tclass ? ` · ratings are ${CLASS_LABEL[r.tclass] ?? r.tclass}` : ""}</p>

    <div className="mt-4 grid grid-cols-2 gap-3">
      <Tile label="Highest rating" value={r.peak ?? "—"} sub={r.peakDate ? fmtDate(r.peakDate) : "No rated games"} />
      <Tile label="Current rating" value={r.current ?? "—"} sub={r.change30 === null ? "No games in 30 days" : `Last 30 days: ${r.change30 > 0 ? "+" : ""}${r.change30}`} tone={r.change30 && r.change30 > 0 ? "text-primary" : undefined} />
      <Tile label="Games played" value={s.games.toLocaleString()} sub={`${s.record.w} W · ${s.record.l} L · ${s.record.d} D`} />
      <Tile label="Win rate" value={`${winPct(s.record)}%`} sub={`${scorePct(s.record)}% if draws count half`} />
      <Tile label="Brilliant moves" value={`★ ${m.brilliant}`} sub={m.lastBrilliant ? <Link to="/games" search={{ id: m.lastBrilliant.id, ply: m.lastBrilliant.ply + 1 } as never} className="underline">See the latest</Link> : "Stars in your sky"} tone="text-gold" />
      <Tile label="Blunders" value={m.blunders.toLocaleString()} sub={`${perGame(m.blunders)} per game`} tone="text-rust" />
      <Tile label="Accuracy" value={s.accuracy.avg !== null ? `${s.accuracy.avg}%` : "—"} sub={s.accuracy.best !== null ? <Link to="/games" search={{ id: s.accuracy.bestGameId } as never} className="underline">Best: {s.accuracy.best}%</Link> : "Average per game"} />
      <Tile label="Best win" value={s.opponents.bestWin?.elo ?? "—"} sub={s.opponents.bestWin ? <Link to="/games" search={{ id: s.opponents.bestWin.id } as never} className="underline">vs {s.opponents.bestWin.name}</Link> : "Highest-rated player beaten"} />
    </div>

    {r.series.length > 2 && <Section title="Rating over time">
      <RatingChart series={r.series} />
    </Section>}

    {m.mine > 0 && <Section title="Your moves" note={`Out of ${m.mine.toLocaleString()} moves the engine read.`}>
      <Bar label="Best move" value={`${pct(m.best, m.mine)}%`} frac={m.best / m.mine} />
      <Bar label="Inaccuracies" value={`${pct(m.inaccuracies, m.mine)}%`} frac={m.inaccuracies / m.mine} tone="bg-gold" />
      <Bar label="Mistakes" value={`${pct(m.mistakes, m.mine)}%`} frac={m.mistakes / m.mine} tone="bg-dry-leaf" />
      <Bar label="Blunders" value={`${pct(m.blunders, m.mine)}%`} frac={m.blunders / m.mine} tone="bg-rust" />
    </Section>}

    <Section title="Results">
      <Bar label="As White" value={`${winPct(s.asWhite)}% wins · ${s.asWhite.n}`} frac={winPct(s.asWhite) / 100} />
      <Bar label="As Black" value={`${winPct(s.asBlack)}% wins · ${s.asBlack.n}`} frac={winPct(s.asBlack) / 100} />
      <Pairs rows={[
        ["Best win streak", `${s.streak.best} in a row`],
        ["Right now", s.streak.currentKind ? `${s.streak.current} ${s.streak.currentKind === "win" ? (s.streak.current > 1 ? "wins" : "win") : s.streak.currentKind === "loss" ? (s.streak.current > 1 ? "losses" : "loss") : (s.streak.current > 1 ? "draws" : "draw")} in a row` : "—"],
      ]} />
      <Endings title="How you win" map={s.endings.won} total={s.record.w} />
      <Endings title="How you lose" map={s.endings.lost} total={s.record.l} tone="bg-rust" />
      {s.record.d > 0 && <Endings title="How you draw" map={s.endings.drawn} total={s.record.d} tone="bg-muted-foreground" />}
    </Section>

    <Section title="Openings" note="How often you play each, and how often you win with it.">
      <Openings title="As White" rows={s.openings.w} total={s.asWhite.n} />
      <Openings title="As Black" rows={s.openings.b} total={s.asBlack.n} />
      {s.firstMoves.length > 0 && <Openings title="Your first move" rows={s.firstMoves} total={s.asWhite.n} />}
      {s.repliesToE4.length > 0 && <Openings title="Against 1.e4" rows={s.repliesToE4} total={s.repliesToE4.reduce((a, x) => a + x.t.n, 0)} />}
      {s.repliesToD4.length > 0 && <Openings title="Against 1.d4" rows={s.repliesToD4} total={s.repliesToD4.reduce((a, x) => a + x.t.n, 0)} />}
    </Section>

    {mistakesTotal > 0 && <Section title="Where mistakes happen" note="Blunders and mistakes, by part of the game.">
      <Bar label="Opening" value={`${pct(s.phase.opening, mistakesTotal)}%`} frac={s.phase.opening / mistakesTotal} tone="bg-rust" />
      <Bar label="Middlegame" value={`${pct(s.phase.middlegame, mistakesTotal)}%`} frac={s.phase.middlegame / mistakesTotal} tone="bg-rust" />
      <Bar label="Endgame" value={`${pct(s.phase.endgame, mistakesTotal)}%`} frac={s.phase.endgame / mistakesTotal} tone="bg-rust" />
      {tagRows.length > 0 && <>
        <p className="mt-4 text-sm font-medium">Most common</p>
        {tagRows.map(([t, c]) => <Bar key={t} label={(TAGS as Record<string, { name: string }>)[t]!.name} value={`${c} · ${perGame(c)}/game`} frac={c / tagRows[0]![1]} tone="bg-rust" />)}
      </>}
    </Section>}

    <Section title="Opponents">
      <Pairs rows={[["Average opponent", s.opponents.avgRating ?? "—"]]} />
      <Score label="Rated higher than you" t={s.opponents.vsHigher} />
      <Score label="About your level" t={s.opponents.vsSimilar} />
      <Score label="Rated lower than you" t={s.opponents.vsLower} />
    </Section>

    <Section title="Habits">
      {s.timeOfDay.filter((x) => x.t.n).map((x) => <Score key={x.label} label={x.label} t={x.t} />)}
      <Pairs rows={[
        ["Average game", s.length.avgMoves ? `${s.length.avgMoves} moves` : "—"],
        ["Quickest win", s.length.shortestWin ? <Link to="/games" search={{ id: s.length.shortestWin.id } as never} className="underline">{s.length.shortestWin.moves} moves</Link> : "—"],
        ["Longest game", s.length.longest ? <Link to="/games" search={{ id: s.length.longest.id } as never} className="underline">{s.length.longest.moves} moves</Link> : "—"],
        ["Most games in a day", s.busiestDay ? `${s.busiestDay.n} · ${fmtDate(s.busiestDay.date)}` : "—"],
      ]} />
    </Section>
  </>;
}

function Tile({ label, value, sub, tone }: { label: string; value: ReactNode; sub: ReactNode; tone?: string | undefined }) {
  return <div className="min-w-0 rounded-lg bg-card p-4">
    <p className="text-xs text-muted-foreground">{label}</p>
    <p className={`mt-1 truncate text-2xl font-medium ${tone ?? ""}`}>{value}</p>
    <p className="mt-1 truncate text-xs text-muted-foreground">{sub}</p>
  </div>;
}
function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return <div className="mt-8"><h2 className="text-base font-medium">{title}</h2>{note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}<div className="mt-3 space-y-3">{children}</div></div>;
}
function Bar({ label, value, frac, tone = "bg-moss" }: { label: string; value: string; frac: number; tone?: string | undefined }) {
  return <div>
    <div className="flex items-baseline justify-between gap-3 text-sm"><span className="min-w-0 truncate">{label}</span><span className="shrink-0 text-muted-foreground">{value}</span></div>
    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10"><div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.max(2, Math.min(100, frac * 100))}%` }} /></div>
  </div>;
}
function Score({ label, t }: { label: string; t: Tally }) {
  return <Bar label={label} value={t.n ? `${winPct(t)}% wins · ${t.n} games` : "No games"} frac={winPct(t) / 100} />;
}
function Pairs({ rows }: { rows: [string, ReactNode][] }) {
  return <dl className="divide-y divide-border rounded-lg bg-card px-4">{rows.map(([k, v]) => <div key={k} className="flex min-h-11 items-center justify-between gap-3 py-2 text-sm"><dt className="text-muted-foreground">{k}</dt><dd className="text-right">{v}</dd></div>)}</dl>;
}
function Endings({ title, map, total, tone }: { title: string; map: Record<string, number>; total: number; tone?: string | undefined }) {
  const rows = Object.entries(map).sort((a, b) => b[1] - a[1]);
  if (!rows.length) return null;
  return <div><p className="mt-2 text-sm font-medium">{title}</p><div className="mt-2 space-y-3">{rows.map(([k, c]) => <Bar key={k} label={k} value={`${pct(c, total)}% · ${c}`} frac={c / total} tone={tone} />)}</div></div>;
}
function Openings({ title, rows, total }: { title: string; rows: { name: string; t: Tally }[]; total: number }) {
  if (!rows.length) return null;
  return <div><p className="mt-2 text-sm font-medium">{title}</p><div className="mt-2 space-y-3">
    {rows.map((o) => <Bar key={o.name} label={o.name} value={`${pct(o.t.n, total)}% of games · ${winPct(o.t)}% wins`} frac={o.t.n / total} />)}
  </div></div>;
}

/** Simple line of your rating, game by game, with the peak marked. */
function RatingChart({ series }: { series: { date: string; elo: number }[] }) {
  const pts = series.length > 300 ? series.filter((_, i) => i % Math.ceil(series.length / 300) === 0 || i === series.length - 1) : series;
  const W = 320, H = 120, P = 6;
  const lo = Math.min(...pts.map((p) => p.elo)), hi = Math.max(...pts.map((p) => p.elo));
  const span = Math.max(hi - lo, 20);
  const x = (i: number) => P + (i / Math.max(pts.length - 1, 1)) * (W - P * 2);
  const y = (e: number) => H - P - ((e - lo) / span) * (H - P * 2);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.elo).toFixed(1)}`).join(" ");
  const peakI = pts.findIndex((p) => p.elo === hi);
  return <figure className="rounded-lg bg-card p-4">
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-32 w-full" role="img" aria-label={`Rating from ${pts[0]!.elo} to ${pts[pts.length - 1]!.elo}, highest ${hi}`}>
      <path d={`${d} L${x(pts.length - 1)} ${H} L${x(0)} ${H}Z`} fill="var(--moss)" fillOpacity={0.12} />
      <path d={d} fill="none" stroke="var(--moss)" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      <circle cx={x(peakI)} cy={y(hi)} r={3.5} fill="var(--gold, #E8C27A)" />
    </svg>
    <figcaption className="mt-2 flex justify-between text-xs text-muted-foreground"><span>{fmtDate(pts[0]!.date)}</span><span>Peak {hi}</span><span>{fmtDate(pts[pts.length - 1]!.date)}</span></figcaption>
  </figure>;
}
