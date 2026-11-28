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

// A leaf shape pointing along +x from its stem, length len and half-width wid.
const leafPath = (len: number, wid: number) => `M0 0 Q${len * 0.45} ${-wid} ${len} 0 Q${len * 0.45} ${wid} 0 0Z`;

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
  const s: number = L?.scale ?? 1;

  return (
    <div ref={box} className="relative w-full overflow-hidden rounded-lg bg-card" style={{ aspectRatio: "3 / 4" }}>
      {L && <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={`Your tree: ${tree.rings} rings`} className="block">
        <defs>
          <radialGradient id="grove-glow"><stop offset="0" stopColor="var(--primary)" stopOpacity={1} /><stop offset="1" stopColor="var(--primary)" stopOpacity={0} /></radialGradient>
          <linearGradient id="grove-soil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--background)" stopOpacity={0.6} /><stop offset="1" stopColor="var(--card)" stopOpacity={0} /></linearGradient>
        </defs>
        <g className={grow ? "grove-grow" : undefined} style={{ transformOrigin: `${width / 2}px ${L.ground}px` }}>
          {/* soft foliage glow, thicker as lines are mastered */}
          {L.canopy.map((c: any, i: number) => <circle key={i} cx={c.x} cy={c.y} r={c.r} fill="url(#grove-glow)" opacity={c.o} />)}
          {/* ground and roots */}
          <rect x={0} y={L.ground} width={width} height={height - L.ground} fill="url(#grove-soil)" />
          <path d={`M0 ${L.ground} Q${width / 2} ${L.ground - 6 * s} ${width} ${L.ground}`} fill="none" stroke="var(--moss)" strokeOpacity={0.35} strokeWidth={1.5 * s} />
          {L.roots.map((r: any) => <path key={r.key} d={r.fill} fill={r.health === "healthy" ? "var(--moss)" : r.health === "needs care" ? "var(--rust)" : "var(--muted-foreground)"} opacity={r.health === "unknown" ? 0.35 : 0.85} />)}
          {/* wood: boughs, extra limbs, trunk with faint ring marks */}
          {L.boughs.map((b: any) => <path key={b.color} d={b.fill} fill="var(--moss)" />)}
          {L.limbs.map((b: any, i: number) => <path key={i} d={b.fill} fill="var(--moss)" />)}
          <path d={L.trunk.d} fill="var(--moss)" />
          {L.trunk.marks.map((d: string, i: number) => <path key={i} d={d} fill="none" stroke="var(--background)" strokeOpacity={0.28} strokeWidth={1.2 * s} strokeLinecap="round" />)}
          {/* opening branches; locked ones are short dashed sprouts */}
          {L.branches.map((b: any) => b.locked
            ? <path key={b.id} d={b.d} fill="none" stroke="var(--muted-foreground)" strokeOpacity={0.45} strokeWidth={1.6 * s} strokeDasharray={`${3 * s} ${4 * s}`} strokeLinecap="round" />
            : <path key={b.id} d={b.fill} fill="var(--moss)" />)}
          {/* leaves */}
          {L.leaves.map((l: any) => {
            if (l.status === "closed") return null;
            const t = `translate(${l.x} ${l.y}) rotate(${l.angle})`;
            return <g key={l.lineId}>
              <path d={l.stem} stroke="var(--moss)" strokeWidth={1.2 * s} />
              {l.status === "bud"
                ? <path transform={t} d={leafPath(11 * s, 4 * s)} fill="var(--card)" stroke="var(--primary)" strokeOpacity={0.75} strokeWidth={1.2 * s} />
                : <>
                  <path transform={t} d={leafPath(18 * s, 7 * s)} fill={l.status === "leaf" ? "var(--primary)" : "var(--dry-leaf)"} />
                  <path transform={t} d={`M${2 * s} 0 L${14 * s} 0`} stroke="var(--background)" strokeOpacity={0.25} strokeWidth={0.8 * s} />
                </>}
              {l.known && <circle cx={l.x} cy={l.y} r={2.2 * s} fill="var(--foreground)" />}
            </g>;
          })}
          {/* golden fruit hangs from its limb */}
          {L.fruit.map((f: any) => <g key={`${f.gameId}|${f.ply}`}>
            {f.stem && <path d={f.stem} fill="none" stroke="var(--moss)" strokeWidth={1.2 * s} />}
            <circle cx={f.x} cy={f.y} r={5.5 * s} fill="var(--gold)" />
            <circle cx={f.x - 1.6 * s} cy={f.y - 1.8 * s} r={1.5 * s} fill="white" opacity={0.5} />
          </g>)}
          {/* weeds at the ground */}
          {L.weeds.map((w: any) => <path key={w.tag} d={`M${w.x} ${w.y} q${-1 * s} ${-8 * s} ${-6 * s} ${-11 * s} M${w.x} ${w.y} q${1 * s} ${-9 * s} ${6 * s} ${-12 * s} M${w.x} ${w.y} v${-9 * s}`} fill="none" stroke="var(--rust)" strokeWidth={2 * s} strokeLinecap="round" />)}
          {/* one label per side for the next branch */}
          {L.branches.filter((b: any) => b.showLabel).map((b: any) => <text key={b.id} x={b.labelX} y={b.labelY} fontSize={10.5 * s} fill="var(--muted-foreground)" textAnchor={b.anchor}>Opens at {b.opensAt}</text>)}
        </g>
        {/* invisible 44px tap areas, drawn last so they sit on top */}
        <g fill="transparent">
          {L.roots.map((r: any) => <path key={r.key} d={r.d} stroke="transparent" strokeWidth={HIT * 2} fill="none" role="button" aria-label={`Root: ${tree.roots.find((x) => x.key === r.key)?.label}`} className="cursor-pointer" onClick={() => onPick({ kind: "root", key: r.key })} />)}
          {L.branches.map((b: any) => <path key={b.id} d={b.d} stroke="transparent" strokeWidth={HIT * 2} fill="none" role="button" aria-label={`Branch: ${b.name}`} className="cursor-pointer" onClick={() => onPick({ kind: "branch", id: b.id })} />)}
          {L.leaves.filter((l: any) => l.status !== "closed").map((l: any) => <circle key={l.lineId} cx={l.x} cy={l.y} r={HIT} role="button" aria-label={`Line: ${tree.lines[l.lineId]?.name ?? ""}`} className="cursor-pointer" onClick={() => onPick({ kind: "line", id: l.lineId })} />)}
          {L.weeds.map((w: any) => <circle key={w.tag} cx={w.x} cy={w.y - 6 * s} r={HIT} role="button" aria-label={`Weed: ${tree.weeds.find((x) => x.tag === w.tag)?.name}`} className="cursor-pointer" onClick={() => onPick({ kind: "weed", tag: w.tag })} />)}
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
