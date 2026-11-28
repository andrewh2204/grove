import { useEffect, useRef, useState, type ReactNode } from "react";
import { treeLayout } from "@/lib/grove";
import type { FruitDetail, TreeSummary } from "@/lib/grove-tree-summary";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

/** What the player tapped on the tree. */
export type TreePick =
  | { kind: "branch"; id: string }
  | { kind: "line"; id: string }
  | { kind: "weed"; tag: string }
  | { kind: "root"; key: string }
  | { kind: "fruit"; key: string };

const STATUS = { leaf: "Leaf · mastered", dry: "Dry leaf · review due", bud: "Bud · ready to learn", closed: "Not ready yet · finish the line before it" } as const;
const HIT = 22; // radius of the invisible 44px tap area
let grewThisSession = false; // the grow animation plays only the first time

/** Draws the tree from the library's treeLayout geometry and opens a sheet on tap. */
export function GroveTree({ tree, username, fruitDetails, pick, onPick }: {
  tree: TreeSummary; username: string; fruitDetails: Record<string, FruitDetail>;
  pick: TreePick | null; onPick: (p: TreePick | null) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [grow] = useState(() => !grewThisSession);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    grewThisSession = true;
    return () => ro.disconnect();
  }, []);
  const height = Math.round(width * 4 / 3);
  const L = width ? treeLayout(tree, { width, height, seed: username }) : null;
  const lineById = new Map(Object.values(tree.branches).flat().flatMap((b) => b.lines.map((l) => [l.id, l] as const)));

  return (
    <div ref={box} className="relative w-full overflow-hidden rounded-lg bg-card" style={{ aspectRatio: "3 / 4" }}>
      {L && <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={`Your tree: ${tree.rings} rings`} className="block">
        <g className={grow ? "grove-grow" : undefined} style={{ transformOrigin: `${width / 2}px ${L.ground}px` }}>
          {/* ground and roots */}
          <line x1={0} x2={width} y1={L.ground} y2={L.ground} stroke="var(--border)" />
          {L.roots.map((r: any) => <path key={r.key} d={r.d} fill="none" strokeWidth={4} strokeLinecap="round" stroke={r.health === "healthy" ? "var(--primary)" : r.health === "needs care" ? "var(--rust)" : "var(--muted-foreground)"} opacity={r.health === "unknown" ? 0.4 : 0.85} />)}
          {/* boughs and trunk */}
          {L.boughs.map((b: any) => <path key={b.color} d={b.d} fill="none" stroke="var(--moss)" strokeWidth={10} strokeLinecap="round" />)}
          <rect x={L.trunk.x} y={L.trunk.y} width={L.trunk.w} height={L.trunk.h} rx={L.trunk.w / 3} fill="var(--moss)" />
          {L.trunk.rings.map((y: number, i: number) => <line key={i} x1={L.trunk.x + 3} x2={L.trunk.x + L.trunk.w - 3} y1={y} y2={y} stroke="var(--background)" strokeOpacity={0.25} />)}
          {/* branches */}
          {L.branches.map((b: any) => <g key={b.id}>
            <path d={b.d} fill="none" stroke={b.locked ? "var(--muted-foreground)" : "var(--moss)"} strokeWidth={b.locked ? 2 : 5} strokeLinecap="round" strokeDasharray={b.locked ? "4 5" : undefined} opacity={b.locked ? 0.5 : 1} />
            {b.locked && <text x={Math.min(width - 4, Math.max(4, b.labelX))} y={Math.max(12, b.labelY)} fontSize={10} fill="var(--muted-foreground)" textAnchor={b.labelX < width / 2 ? "start" : "end"} paintOrder="stroke" stroke="var(--card)" strokeWidth={3}>Opens at {b.opensAt}</text>}
          </g>)}
          {/* leaves */}
          {L.leaves.map((l: any) => {
            if (l.status === "closed") return null;
            const known = lineById.get(l.lineId)?.known;
            return <g key={l.lineId}>
              {l.status === "bud" ? <circle cx={l.x} cy={l.y} r={3.5} fill="none" stroke="var(--foreground)" strokeWidth={1.2} />
                : <circle cx={l.x} cy={l.y} r={5.5} fill={l.status === "leaf" ? "var(--primary)" : "var(--dry-leaf)"} />}
              {known && <path d={`M${l.x - 2.5} ${l.y} l1.8 1.8 l3.2 -3.6`} fill="none" stroke="var(--background)" strokeWidth={1.4} strokeLinecap="round" />}
            </g>;
          })}
          {/* weeds and fruit */}
          {L.weeds.map((w: any) => <path key={w.tag} d={`M${w.x} ${w.y} q-1 -8 -6 -11 M${w.x} ${w.y} q1 -9 6 -12 M${w.x} ${w.y} v-9`} fill="none" stroke="var(--rust)" strokeWidth={2} strokeLinecap="round" />)}
          {L.fruit.map((f: any) => <circle key={`${f.gameId}|${f.ply}`} cx={f.x} cy={f.y} r={5} fill="var(--gold)" />)}
        </g>
        {/* invisible 44px tap areas, drawn last so they sit on top */}
        <g fill="transparent">
          {L.roots.map((r: any) => <path key={r.key} d={r.d} stroke="transparent" strokeWidth={HIT * 2} fill="none" role="button" aria-label={`Root: ${tree.roots.find((x) => x.key === r.key)?.label}`} className="cursor-pointer" onClick={() => onPick({ kind: "root", key: r.key })} />)}
          {L.branches.map((b: any) => <path key={b.id} d={b.d} stroke="transparent" strokeWidth={HIT * 2} fill="none" role="button" aria-label={`Branch: ${b.name}`} className="cursor-pointer" onClick={() => onPick({ kind: "branch", id: b.id })} />)}
          {L.leaves.filter((l: any) => l.status !== "closed").map((l: any) => <circle key={l.lineId} cx={l.x} cy={l.y} r={HIT} role="button" aria-label={`Line: ${lineById.get(l.lineId)?.name ?? ""}`} className="cursor-pointer" onClick={() => onPick({ kind: "line", id: l.lineId })} />)}
          {L.weeds.map((w: any) => <circle key={w.tag} cx={w.x} cy={w.y - 6} r={HIT} role="button" aria-label={`Weed: ${tree.weeds.find((x) => x.tag === w.tag)?.name}`} className="cursor-pointer" onClick={() => onPick({ kind: "weed", tag: w.tag })} />)}
          {L.fruit.map((f: any) => <circle key={`${f.gameId}|${f.ply}`} cx={f.x} cy={f.y} r={HIT} role="button" aria-label="Golden fruit: a brilliant move" className="cursor-pointer" onClick={() => onPick({ kind: "fruit", key: `${f.gameId}|${f.ply}` })} />)}
        </g>
      </svg>}
      <TreeSheet tree={tree} fruitDetails={fruitDetails} pick={pick} onClose={() => onPick(null)} />
    </div>
  );
}

/** Bottom sheet with plain-word details for whatever was tapped. */
function TreeSheet({ tree, fruitDetails, pick, onClose }: { tree: TreeSummary; fruitDetails: Record<string, FruitDetail>; pick: TreePick | null; onClose: () => void }) {
  const branches = [...tree.branches.w, ...tree.branches.b];
  let title = "", subtitle = "", body: ReactNode = null;
  if (pick?.kind === "branch") {
    const b = branches.find((x) => x.id === pick.id);
    title = b?.name ?? "Branch"; subtitle = b?.locked ? `Branch · opens at ${b.opensAt}` : "Branch · an opening you can grow";
    body = b && !b.locked ? <ul className="space-y-3">{b.lines.map((l) => <li key={l.id} className="text-sm"><p className="break-words">{l.name}</p><p className="text-xs text-muted-foreground">{l.known ? "Known line · ready to confirm" : STATUS[l.status]}</p></li>)}</ul>
      : <p className="text-sm text-muted-foreground">Keep playing. This branch opens when you reach {b?.opensAt}.</p>;
  } else if (pick?.kind === "line") {
    const status = branches.flatMap((b) => b.lines).find((l) => l.id === pick.id);
    const line = tree.lines[pick.id];
    title = line?.name ?? status?.name ?? "Line"; subtitle = status ? (status.known ? "Known line · ready to confirm" : STATUS[status.status]) : "";
    body = <div className="space-y-4">
      {line?.idea && <p className="text-sm leading-relaxed">{line.idea}</p>}
      {line?.moves && <p className="break-words font-mono text-xs leading-relaxed text-muted-foreground">{line.moves.map((m, i) => (i % 2 === 0 ? `${i / 2 + 1}. ` : "") + m).join(" ")}</p>}
      <Button variant="secondary" disabled className="min-h-11 w-full">Drill · Coming next</Button>
    </div>;
  } else if (pick?.kind === "weed") {
    const w = tree.weeds.find((x) => x.tag === pick.tag);
    title = w?.name ?? "Weed"; subtitle = `Weed · a mistake that keeps coming back · ${w?.count ?? 0} times`;
    body = <p className="text-sm leading-relaxed">{w?.tip}</p>;
  } else if (pick?.kind === "root") {
    const r = tree.roots.find((x) => x.key === pick.key);
    title = r?.label ?? "Root"; subtitle = "Root · a fundamental skill";
    body = <p className={`text-sm ${r?.health === "healthy" ? "text-primary" : r?.health === "needs care" ? "text-rust" : "text-muted-foreground"}`}>{r?.health === "unknown" ? "Not read yet" : r?.health === "healthy" ? "Healthy" : "Needs care"} · {r?.perGame.toFixed(2)} mistakes per game</p>;
  } else if (pick?.kind === "fruit") {
    const f = fruitDetails[pick.key];
    title = "Golden fruit"; subtitle = "A brilliant move you found";
    body = f ? <div className="space-y-2 text-sm"><p>vs {f.opponent}{f.date ? ` · ${f.date}` : ""}</p><p className="font-mono">{f.moveNumber}{f.color === "w" ? "." : "..."} {f.san}</p><p className="text-xs text-muted-foreground">Game review comes in a later step.</p></div> : null;
  }
  return <Sheet open={!!pick} onOpenChange={(o) => !o && onClose()}>
    <SheetContent side="bottom" className="max-h-[80svh] overflow-y-auto rounded-t-xl">
      <SheetHeader className="text-left"><SheetTitle className="break-words pr-8">{title}</SheetTitle><SheetDescription>{subtitle}</SheetDescription></SheetHeader>
      <div className="mt-5 pb-4">{body}</div>
    </SheetContent>
  </Sheet>;
}
