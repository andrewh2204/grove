import { useEffect, useRef, useState, type ReactNode } from "react";
import { treeLayout } from "@/lib/grove";
import type { FruitDetail, TreeSummary } from "@/lib/grove-tree-summary";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useNavigate } from "@tanstack/react-router";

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

// Colours for the glowing tree (teal light on a deep night background).
const T = { bg0: "#0B141C", bg1: "#0F1C22", teal: "#3FD9B6", core: "#9AFBE6", dim: "#2A8F7E", gold: "#F2C14E", rust: "#E07A4F", dry: "#C9A86A", muted: "#93A39E" };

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
  const g: number = L?.growScale ?? 1;
  const grown = L ? `translate(${L.cx} ${L.ground}) scale(${g}) translate(${-L.cx} ${-L.ground})` : undefined;

  return (
    <div ref={box} className="relative w-full overflow-hidden rounded-lg bg-card" style={{ aspectRatio: "3 / 4" }}>
      {L && <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={`Your tree: ${tree.rings} rings`} className="block">
        <defs>
          <radialGradient id="grove-bg" cx="0.5" cy="0.45" r="0.75"><stop offset="0" stopColor={T.bg1} /><stop offset="1" stopColor={T.bg0} /></radialGradient>
          <radialGradient id="grove-halo"><stop offset="0" stopColor={T.teal} stopOpacity={1} /><stop offset="1" stopColor={T.teal} stopOpacity={0} /></radialGradient>
          <filter id="grove-glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={2.6 * s} result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
          <filter id="grove-soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={1.2 * s} /></filter>
        </defs>
        <rect width={width} height={height} fill="url(#grove-bg)" />
        {L.motes.map((m: any, i: number) => <circle key={i} cx={m.x} cy={m.y} r={m.r} fill={T.core} opacity={m.o * 0.6} filter="url(#grove-soft)" />)}
        {/* Young trees are drawn smaller and grow toward full size. */}
        <g transform={grown}>
          <g className={grow ? "grove-grow" : undefined} style={{ transformOrigin: `${L.cx}px ${L.ground}px` }}>
            {L.canopy.map((c: any, i: number) => <circle key={i} cx={c.x} cy={c.y} r={c.r * 1.1} fill="url(#grove-halo)" opacity={c.o * 0.55} />)}
            <g filter="url(#grove-glow)">
              {L.rootlets.map((r: any, i: number) => <path key={i} d={r.d} fill="none" stroke={T.teal} strokeWidth={r.w} strokeLinecap="round" opacity={0.7} />)}
              {L.roots.map((r: any) => <path key={r.key} d={r.d} fill="none" stroke={r.health === "needs care" ? T.rust : r.health === "healthy" ? T.teal : T.dim} strokeWidth={2.2 * s} strokeLinecap="round" opacity={0.9} />)}
              <path d={L.trunk.d} fill={T.teal} fillOpacity={0.12} stroke={T.teal} strokeWidth={1.2 * s} />
              {L.strands.map((t: any, i: number) => <path key={i} d={t.d} fill="none" stroke={T.teal} strokeWidth={t.w} strokeLinecap="round" opacity={0.8} />)}
              {L.boughs.map((b: any) => <path key={b.color} d={b.fill} fill={T.teal} />)}
              {L.limbs.map((b: any, i: number) => <path key={i} d={b.fill} fill={T.teal} />)}
              {L.branches.map((b: any) => b.locked
                ? <path key={b.id} d={b.d} fill="none" stroke={T.muted} strokeOpacity={0.5} strokeWidth={1.2 * s} strokeDasharray={`${2.5 * s} ${4 * s}`} strokeLinecap="round" />
                : <path key={b.id} d={b.fill} fill={T.teal} />)}
              {L.twigs.map((t: any, i: number) => <path key={i} d={t.d} fill="none" stroke={T.teal} strokeWidth={t.w} strokeLinecap="round" opacity={0.6} />)}
              {L.decoLeaves.map((l: any, i: number) => <path key={i} transform={`translate(${l.x} ${l.y}) rotate(${l.angle})`} d={leafPath(7 * s, 2.8 * s)} fill={T.teal} fillOpacity={0.25} stroke={T.teal} strokeWidth={0.7 * s} opacity={0.8} />)}
            </g>
            {/* the player's lines, fruit and sparks sit on top */}
            <g filter="url(#grove-glow)">
              {L.leaves.map((l: any) => {
                if (l.status === "closed") return null;
                const t = `translate(${l.x} ${l.y}) rotate(${l.angle})`;
                return <g key={l.lineId}>
                  <path d={l.stem} stroke={T.teal} strokeWidth={0.9 * s} />
                  {l.status === "bud"
                    ? <path transform={t} d={leafPath(11 * s, 4.2 * s)} fill={T.bg0} fillOpacity={0.6} stroke={T.core} strokeWidth={1.1 * s} />
                    : <path transform={t} d={leafPath(15 * s, 6 * s)} fill={l.status === "leaf" ? T.core : T.dry} />}
                  {l.known && <circle cx={l.x} cy={l.y} r={1.8 * s} fill="white" />}
                </g>;
              })}
              {L.sparks.map((sp: any, i: number) => <circle key={i} cx={sp.x} cy={sp.y} r={sp.r} fill={T.core} />)}
              {L.fruit.map((f: any) => <g key={`${f.gameId}|${f.ply}`}>
                {f.stem && <path d={f.stem} fill="none" stroke={T.teal} strokeWidth={0.9 * s} />}
                <circle cx={f.x} cy={f.y} r={4.8 * s} fill={T.gold} />
              </g>)}
            </g>
            {L.weeds.map((w: any) => <path key={w.tag} d={`M${w.x} ${w.y} q${-1 * s} ${-8 * s} ${-6 * s} ${-11 * s} M${w.x} ${w.y} q${1 * s} ${-9 * s} ${6 * s} ${-12 * s} M${w.x} ${w.y} v${-9 * s}`} fill="none" stroke={T.rust} strokeWidth={1.8 * s} strokeLinecap="round" filter="url(#grove-glow)" />)}
          </g>
        </g>
        {/* one label per side for the next branch, placed where the grown tree puts it */}
        {L.branches.filter((b: any) => b.showLabel).map((b: any) => <text key={b.id} x={L.cx + (b.labelX - L.cx) * g} y={L.ground + (b.labelY - L.ground) * g} fontSize={10.5 * s} fill={T.muted} textAnchor={b.anchor} paintOrder="stroke" stroke={T.bg0} strokeWidth={3 * s}>Opens at {b.opensAt}</text>)}
        {/* invisible 44px tap areas, drawn last so they sit on top */}
        <g transform={grown} fill="transparent">
          {L.roots.map((r: any) => <path key={r.key} d={r.d} stroke="transparent" strokeWidth={HIT * 2 / g} fill="none" role="button" aria-label={`Root: ${tree.roots.find((x) => x.key === r.key)?.label}`} className="cursor-pointer" onClick={() => onPick({ kind: "root", key: r.key })} />)}
          {L.branches.map((b: any) => <path key={b.id} d={b.d} stroke="transparent" strokeWidth={HIT * 2 / g} fill="none" role="button" aria-label={`Branch: ${b.name}`} className="cursor-pointer" onClick={() => onPick({ kind: "branch", id: b.id })} />)}
          {L.leaves.filter((l: any) => l.status !== "closed").map((l: any) => <circle key={l.lineId} cx={l.x} cy={l.y} r={HIT / g} role="button" aria-label={`Line: ${tree.lines[l.lineId]?.name ?? ""}`} className="cursor-pointer" onClick={() => onPick({ kind: "line", id: l.lineId })} />)}
          {L.weeds.map((w: any) => <circle key={w.tag} cx={w.x} cy={w.y - 6 * s} r={HIT / g} role="button" aria-label={`Weed: ${tree.weeds.find((x) => x.tag === w.tag)?.name}`} className="cursor-pointer" onClick={() => onPick({ kind: "weed", tag: w.tag })} />)}
          {L.fruit.map((f: any) => <circle key={`${f.gameId}|${f.ply}`} cx={f.x} cy={f.y} r={HIT / g} role="button" aria-label="Golden fruit: a brilliant move" className="cursor-pointer" onClick={() => onPick({ kind: "fruit", key: `${f.gameId}|${f.ply}` })} />)}
        </g>
      </svg>}
      <TreeSheet tree={tree} fruitDetails={fruitDetails} pick={pick} onClose={() => onPick(null)} />
    </div>
  );
}

/** Bottom sheet with plain-word details for whatever was tapped. */
function TreeSheet({ tree, fruitDetails, pick, onClose }: { tree: TreeSummary; fruitDetails: Record<string, FruitDetail>; pick: TreePick | null; onClose: () => void }) {
  const navigate = useNavigate();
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
    const lineId = pick.id;
    title = line?.name ?? status?.name ?? "Line"; subtitle = status ? (status.known ? "Known line · ready to confirm" : STATUS[status.status]) : "";
    body = <div className="space-y-4">
      {line?.idea && <p className="text-sm leading-relaxed">{line.idea}</p>}
      {line?.moves && <p className="break-words font-mono text-xs leading-relaxed text-muted-foreground">{line.moves.map((m, i) => (i % 2 === 0 ? `${i / 2 + 1}. ` : "") + m).join(" ")}</p>}
      {status?.status !== "closed" && <Button className="min-h-11 w-full" onClick={() => { onClose(); void navigate({ to: "/train", search: { line: lineId } }); }}>{status?.status === "bud" ? "Learn this line" : "Practice"}</Button>}
    </div>;
  } else if (pick?.kind === "weed") {
    const w = tree.weeds.find((x) => x.tag === pick.tag);
    const tag = pick.tag;
    title = w?.name ?? "Weed"; subtitle = `Weed · a mistake that keeps coming back · ${w?.count ?? 0} times`;
    body = <div className="space-y-4"><p className="text-sm leading-relaxed">{w?.tip}</p>
      <Button className="min-h-11 w-full" onClick={() => { onClose(); void navigate({ to: "/train", search: { weed: tag } }); }}>Pull this weed</Button></div>;
  } else if (pick?.kind === "root") {
    const r = tree.roots.find((x) => x.key === pick.key);
    title = r?.label ?? "Root"; subtitle = "Root · a fundamental skill";
    body = <p className={`text-sm ${r?.health === "healthy" ? "text-primary" : r?.health === "needs care" ? "text-rust" : "text-muted-foreground"}`}>{r?.health === "unknown" ? "Not read yet" : r?.health === "healthy" ? "Healthy" : "Needs care"} · {r?.perGame.toFixed(2)} mistakes per game</p>;
  } else if (pick?.kind === "fruit") {
    const f = fruitDetails[pick.key];
    title = "Golden fruit"; subtitle = "A brilliant move you found";
    body = f ? <div className="space-y-2 text-sm"><p>vs {f.opponent}{f.date ? ` · ${f.date}` : ""}</p><p className="font-mono">{f.moveNumber}{f.color === "w" ? "." : "..."} {f.san}</p><Button className="min-h-11 w-full" onClick={() => { onClose(); void navigate({ to: "/games", search: { id: f.gameId, ply: f.ply + 1 } }); }}>See it in the game</Button></div> : null;
  }
  return <Sheet open={!!pick} onOpenChange={(o) => !o && onClose()}>
    <SheetContent side="bottom" className="max-h-[80svh] overflow-y-auto rounded-t-xl">
      <SheetHeader className="text-left"><SheetTitle className="break-words pr-8">{title}</SheetTitle><SheetDescription>{subtitle}</SheetDescription></SheetHeader>
      <div className="mt-5 pb-4">{body}</div>
    </SheetContent>
  </Sheet>;
}
