import type React from "react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode, type WheelEvent as RWheelEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Spot, Tier } from "@/lib/grove-tiers";

// Marker looks per kind. Colour is never the only signal: each card also says what it is.
const MARK: Record<Spot["kind"], { ring: string; label: string }> = {
  bud: { ring: "#9AFBE6", label: "Bud" },
  leaf: { ring: "#9AFBE6", label: "Leaf" },
  dry: { ring: "#C9A86A", label: "Dry leaf" },
  known: { ring: "#9AFBE6", label: "Known line" },
  weed: { ring: "#B98A68", label: "Disease" },
  root: { ring: "#7FD9C2", label: "Root" },
  fruit: { ring: "#F4E3B0", label: "Star" },
};

// Small stable random number per spot, so each leaf keeps its own angle.
const hash = (k: string) => { let h = 2166136261; for (let i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 1000) / 1000; };
const LEAF = (L: number) => `M0 ${L * 0.5} C${-L * 0.42} ${L * 0.15} ${-L * 0.34} ${-L * 0.3} 0 ${-L * 0.55} C${L * 0.34} ${-L * 0.3} ${L * 0.42} ${L * 0.15} 0 ${L * 0.5}Z`;

/** How a spot is drawn: at the scale of the picture, in its own light, so it sits in the art. */
function SpotArt({ s, at, u, tierW, selected }: { s: Spot; at: [number, number]; u: number; tierW: number; selected: boolean }) {
  const [x, y] = at;
  const halo = selected ? <circle cx={x} cy={y} r={u * 1.35} fill="none" stroke="#E6EEEA" strokeOpacity={0.45} strokeWidth={u * 0.07} className="grove-breathe" /> : null;
  if (s.kind === "fruit") return <g>
    <circle cx={x} cy={y} r={u * (selected ? 0.32 : 0.2)} fill="#FFF6DA" filter="url(#spot-glow)" />{halo}
  </g>;
  if (s.kind === "root") {
    const care = s.subtitle.includes("Needs care"), unknown = s.subtitle.includes("Not read");
    return <g><circle cx={x} cy={y} r={u * 0.26} fill={care ? "#5FA79A" : "#BFFFEF"} opacity={unknown ? 0.25 : care ? 0.5 : 0.8} filter="url(#spot-glow)" />{halo}</g>;
  }
  if (s.kind === "weed") return <g>
    <ellipse cx={x} cy={y} rx={u * 0.95} ry={u * 0.6} fill="url(#blight)" transform={`rotate(${(hash(s.key) - 0.5) * 60} ${x} ${y})`} />
    {[0.3, 0.55, 0.8].map((k, i) => <circle key={i} cx={x + (hash(s.key + i) - 0.5) * u * 1.4} cy={y + (hash(s.key + k) - 0.5) * u * 0.8} r={u * 0.09} fill="#1A120D" opacity={0.8} />)}
    {selected && <ellipse cx={x} cy={y} rx={u * 1.15} ry={u * 0.78} fill="none" stroke="#B98A68" strokeOpacity={0.55} strokeWidth={u * 0.06} className="grove-breathe" />}
  </g>;
  // Leaves: an outline in the tree's own light. Grown ones fill in, dry ones turn amber.
  // Sit on a painted leaf: same angle, a little larger than the leaf so the outline traces it.
  // New art (tiers 1-5): the slot stores the painted leaf's real length, so the outline traces it.
  // The old wide tier 6 stored a rough size, so it keeps the old clamped sizing.
  const L = !s.shape ? u * 1.7 : tierW < 2000 ? s.shape[1] * tierW : Math.min(u * 2.6, Math.max(u * 1.1, s.shape[1] * tierW * 1.5));
  const rot = s.shape ? s.shape[0] : (hash(s.key) - 0.5) * 110;
  const stroke = s.kind === "dry" ? "#C9A86A" : "#BFFFEF";
  const fill = s.kind === "leaf" ? "#7FF2D2" : s.kind === "dry" ? "#C9A86A" : "none";
  return <g transform={`translate(${x} ${y}) rotate(${rot})`}>
    <path d={LEAF(L)} fill={fill} fillOpacity={0.28} stroke={stroke} strokeOpacity={selected ? 1 : s.kind === "bud" ? 0.55 : 0.8} strokeWidth={u * (selected ? 0.13 : 0.09)} filter="url(#spot-glow)"
      className={s.kind === "bud" && !selected ? "gv-shimmer" : undefined} style={{ ["--w" as string]: `${-hash(s.key) * 5}s` }} />
    <path d={`M0 ${L * 0.45} L0 ${-L * 0.4}`} stroke={stroke} strokeOpacity={0.4} strokeWidth={u * 0.05} />
    {s.kind === "known" && <circle r={u * 0.12} fill="#BFFFEF" />}
    {selected && <circle r={u * 1.35} fill="none" stroke="#E6EEEA" strokeOpacity={0.45} strokeWidth={u * 0.07} className="grove-breathe" />}
  </g>;
}

type View = { x: number; y: number; s: number };

/**
 * The tree's own life: a slow glow breathing in the canopy, fireflies drifting up through the
 * branches, and faint stars twinkling. Drawn in picture coordinates so it zooms with the art.
 * Positions come from a fixed seed, so the scene looks the same on every visit. Still if reduced motion is on.
 */
function Alive({ tier, u }: { tier: Tier; u: number }) {
  const W = tier.w, H = tier.h;
  const xs = tier.leaf.map((l) => l[0]!), ys = tier.leaf.map((l) => l[1]!);
  const box = xs.length ? { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) } : { x0: 0.35, x1: 0.65, y0: 0.3, y1: 0.55 };
  const cx = ((box.x0 + box.x1) / 2) * W, cy = ((box.y0 + box.y1) / 2) * H;
  const rx = Math.max((box.x1 - box.x0) * W * 0.75, u * 6), ry = Math.max((box.y1 - box.y0) * H * 0.85, u * 5);
  const r = (k: string) => hash(`${tier.n}:${k}`);
  const flies = Array.from({ length: tier.n >= 4 ? 18 : 12 }, (_, i) => ({
    x: (box.x0 - 0.06 + r(`fx${i}`) * (box.x1 - box.x0 + 0.12)) * W,
    y: (box.y0 + r(`fy${i}`) * (tier.ground - box.y0)) * H,
    size: u * (0.22 + r(`fs${i}`) * 0.25),
    style: { "--d": `${9 + r(`fd${i}`) * 9}s`, "--w": `${-r(`fw${i}`) * 18}s`, "--dx": `${(r(`fdx${i}`) - 0.5) * u * 5}px`, "--dy": `${-u * (3 + r(`fdy${i}`) * 5)}px`, "--o": `${0.5 + r(`fo${i}`) * 0.5}` },
  }));
  const stars = Array.from({ length: 22 }, (_, i) => ({
    x: r(`sx${i}`) * W, y: r(`sy${i}`) * Math.min(box.y0 + 0.1, tier.ground - 0.1) * H,
    size: u * (0.05 + r(`ss${i}`) * 0.08),
    style: { "--d": `${3 + r(`sd${i}`) * 5}s`, "--w": `${-r(`sw${i}`) * 8}s` },
  }));
  return <g>
    <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="url(#gv-aura)" className="gv-aura" style={{ mixBlendMode: "screen" }} />
    <ellipse cx={0.5 * W} cy={tier.ground * H} rx={rx * 0.9} ry={u * 5} fill="url(#gv-aura)" className="gv-aura" style={{ mixBlendMode: "screen", animationDelay: "-3.5s" }} />
    {stars.map((t, i) => <circle key={`s${i}`} cx={t.x} cy={t.y} r={t.size} fill="#E8FFF8" className="gv-twinkle" style={t.style as React.CSSProperties} />)}
    {flies.map((f, i) => <circle key={`f${i}`} cx={f.x} cy={f.y} r={f.size} fill="url(#gv-fly)" className="gv-fly" style={f.style as React.CSSProperties} />)}
  </g>;
}

/**
 * Full-screen tree: drag to move, pinch or scroll to zoom. The strip at the bottom lists every
 * clickable thing on the tree; scrolling it flies the view to that spot, and tapping a spot on the
 * tree scrolls the strip to its card. Each card has a short description and one Start button.
 */
export function TreeExplorer({ tier, spots, header, progress, top, onClose }: { tier: Tier; spots: Spot[]; header: string; progress?: number; top?: ReactNode; onClose?: () => void }) {
  const navigate = useNavigate();
  const stage = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState<View>({ x: 0, y: 0, s: 1 });
  const [animate, setAnimate] = useState(false);
  const [sel, setSel] = useState(0);
  // "cover": the smallest zoom where the picture still fills the whole area, so no empty space shows.
  const fit = size.w ? Math.max(size.w / tier.w, size.h / tier.h) : 1;
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ moved: boolean; start?: { x: number; y: number; view: View; dist?: number; mid?: { x: number; y: number } } }>({ moved: false });
  const fromStrip = useRef(false);

  useLayoutEffect(() => {
    const el = stage.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el); return () => ro.disconnect();
  }, []);

  const clamp = useCallback((v: View): View => {
    const s = Math.min(Math.max(v.s, fit), fit * 6);
    // edges of the picture never come inside the screen
    const minX = size.w - tier.w * s, minY = size.h - tier.h * s;
    return { s, x: Math.min(0, Math.max(minX, v.x)), y: Math.min(0, Math.max(minY, v.y)) };
  }, [fit, size, tier]);

  const home = useCallback((): View => clamp({ s: fit, x: (size.w - tier.w * fit) / 2, y: (size.h - tier.h * fit) / 2 }), [clamp, fit, size, tier]);
  const flyTo = useCallback((spot: Spot | undefined) => {
    setAnimate(true);
    if (!spot?.at) setView(home());
    else {
      // wide pictures are already zoomed in a lot just to fill a tall screen, so they don't zoom further
      const base = tier.w * fit > size.w * 1.8 ? 1 : 1.35;
      const s = Math.max(fit * base, Math.min(view.s, fit * 3));
      setView(clamp({ s, x: size.w / 2 - spot.at[0] * tier.w * s, y: size.h * 0.45 - spot.at[1] * tier.h * s }));
    }
    window.setTimeout(() => setAnimate(false), 480);
  }, [clamp, fit, home, size, tier, view.s]);

  // Start fitted, then fly to the first spot.
  const started = useRef(false);
  useEffect(() => {
    if (!size.w || started.current) return;
    started.current = true; setView(home());
    const t = window.setTimeout(() => flyTo(spots[0]), 350);
    return () => window.clearTimeout(t);
  }, [size.w]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- gestures ----
  function down(e: RPointerEvent) {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setAnimate(false);
    const pts = [...pointers.current.values()];
    gesture.current = { moved: false, start: { x: pts[0]!.x, y: pts[0]!.y, view } };
    if (pts.length === 2) {
      const [a, b] = pts as [{ x: number; y: number }, { x: number; y: number }];
      gesture.current.start = { x: 0, y: 0, view, dist: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
    }
  }
  function move(e: RPointerEvent) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const st = gesture.current.start; if (!st) return;
    const rect = stage.current!.getBoundingClientRect();
    const pts = [...pointers.current.values()];
    if (pts.length >= 2 && st.dist && st.mid) {
      const [a, b] = pts as [{ x: number; y: number }, { x: number; y: number }];
      const k = Math.hypot(a.x - b.x, a.y - b.y) / st.dist;
      const mx = st.mid.x - rect.left, my = st.mid.y - rect.top;
      const s = st.view.s * k;
      setView(clamp({ s, x: mx - (mx - st.view.x) * (s / st.view.s), y: my - (my - st.view.y) * (s / st.view.s) }));
      gesture.current.moved = true;
    } else {
      const dx = e.clientX - st.x, dy = e.clientY - st.y;
      if (Math.abs(dx) + Math.abs(dy) > 6) gesture.current.moved = true;
      setView(clamp({ ...st.view, x: st.view.x + dx, y: st.view.y + dy }));
    }
  }
  function up(e: RPointerEvent) {
    pointers.current.delete(e.pointerId);
    const pts = [...pointers.current.values()];
    if (pts.length === 1) gesture.current.start = { x: pts[0]!.x, y: pts[0]!.y, view };
  }
  function wheel(e: RWheelEvent) {
    const rect = stage.current!.getBoundingClientRect();
    const mx = e.clientX - rect.left, my = e.clientY - rect.top;
    const s = view.s * Math.exp(-e.deltaY * 0.0015);
    setAnimate(false);
    setView(clamp({ s, x: mx - (mx - view.x) * (s / view.s), y: my - (my - view.y) * (s / view.s) }));
  }

  // ---- strip <-> tree ----
  function pick(i: number) {
    setSel(i); flyTo(spots[i]);
    fromStrip.current = true;
    const card = strip.current?.children[i] as HTMLElement | undefined;
    card?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    window.setTimeout(() => { fromStrip.current = false; }, 600);
  }
  const scrollTimer = useRef<number>();
  function onStripScroll() {
    if (fromStrip.current) return;
    window.clearTimeout(scrollTimer.current);
    scrollTimer.current = window.setTimeout(() => {
      const el = strip.current; if (!el) return;
      const mid = el.scrollLeft + el.clientWidth / 2;
      let best = 0, d = Infinity;
      [...el.children].forEach((c, i) => { const h = c as HTMLElement; const cm = h.offsetLeft + h.offsetWidth / 2; if (Math.abs(cm - mid) < d) { d = Math.abs(cm - mid); best = i; } });
      if (best !== sel) { setSel(best); flyTo(spots[best]); }
    }, 140);
  }

  // Spot art is drawn to the scale of the picture; the big tree has finer detail, so its spots are smaller.
  const u = tier.w * (tier.n === 6 ? 0.0075 : 0.012);
  const current = spots[sel];

  // As the Grow page it fills the screen above the tab bar; as a pop-up it covers everything.
  const frame = onClose ? "fixed inset-0 z-[60]" : "fixed inset-x-0 top-0 bottom-[calc(80px+env(safe-area-inset-bottom,0px))] z-[5]";
  return <div className={`${frame} flex flex-col bg-[#0B141C]`} role={onClose ? "dialog" : "region"} aria-label="Your tree">
    <div className="mx-auto flex w-full max-w-xl shrink-0 items-center justify-between gap-3 px-5 pt-[max(12px,env(safe-area-inset-top))]">
      <div className="min-w-0 flex-1 py-2">
        <p className="truncate text-sm">{header}</p>
        {progress !== undefined && <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label="Growth to the next tree">
          <div className="h-full rounded-full bg-[#7FD9C2]" style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>}
      </div>
      {onClose && <Button variant="ghost" size="icon" className="size-11" aria-label="Close tree" onClick={onClose}><X /></Button>}
    </div>
    {top}

    <div ref={stage} className="relative flex-1 touch-none overflow-hidden" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up} onWheel={wheel}>
      <div className="absolute left-0 top-0 origin-top-left" style={{ width: tier.w, height: tier.h, transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})`, transition: animate ? "transform 450ms cubic-bezier(0.2,0.7,0.2,1)" : "none" }}>
        <img src={tier.src} alt="" width={tier.w} height={tier.h} draggable={false} className="pointer-events-none block select-none" />
        <svg className="pointer-events-none absolute inset-0" width={tier.w} height={tier.h} viewBox={`0 0 ${tier.w} ${tier.h}`} aria-hidden="true">
          <defs>
            <style>{".grove-breathe{animation:grove-breathe 2.4s ease-in-out infinite}@keyframes grove-breathe{0%,100%{opacity:.35}50%{opacity:1}}.gv-fly{animation:gv-fly var(--d) ease-in-out var(--w) infinite;opacity:0}@keyframes gv-fly{0%{transform:translate(0,0);opacity:0}15%{opacity:var(--o)}50%{transform:translate(var(--dx),calc(var(--dy) * .5))}85%{opacity:var(--o)}100%{transform:translate(calc(var(--dx) * -.4),var(--dy));opacity:0}}.gv-twinkle{animation:gv-twinkle var(--d) ease-in-out var(--w) infinite}@keyframes gv-twinkle{0%,100%{opacity:.15}50%{opacity:.95}}.gv-aura{animation:gv-aura 7s ease-in-out infinite}@keyframes gv-aura{0%,100%{opacity:.25}50%{opacity:.55}}.gv-shimmer{animation:gv-shimmer 5s ease-in-out var(--w) infinite}@keyframes gv-shimmer{0%,100%{stroke-opacity:.45}50%{stroke-opacity:.95}}@media (prefers-reduced-motion: reduce){.grove-breathe,.gv-twinkle,.gv-aura,.gv-shimmer{animation:none}.gv-fly{animation:none;opacity:.5}}"}</style>
            <filter id="spot-glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation={u * 0.35} result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
            <radialGradient id="gv-fly"><stop offset="0" stopColor="#E9FFF8" /><stop offset="0.35" stopColor="#8EF5DA" stopOpacity={0.8} /><stop offset="1" stopColor="#5FE3C0" stopOpacity={0} /></radialGradient>
            <radialGradient id="gv-aura"><stop offset="0" stopColor="#5FE3C0" stopOpacity={0.5} /><stop offset="1" stopColor="#5FE3C0" stopOpacity={0} /></radialGradient>
            <radialGradient id="blight"><stop offset="0" stopColor="#07090A" stopOpacity={0.95} /><stop offset="0.55" stopColor="#2A1D14" stopOpacity={0.7} /><stop offset="1" stopColor="#2A1D14" stopOpacity={0} /></radialGradient>
          </defs>
          <Alive tier={tier} u={u} />
          {spots.map((s, i) => s.at && <SpotArt key={s.key} s={s} at={[s.at[0] * tier.w, s.at[1] * tier.h]} u={u} tierW={tier.w} selected={i === sel} />)}
        </svg>
        {/* invisible tap targets, a steady 40px on screen at any zoom */}
        {spots.map((s, i) => s.at && <button key={s.key} aria-label={`${MARK[s.kind].label}: ${s.title}`} className="absolute rounded-full"
          style={{ left: s.at[0] * tier.w, top: s.at[1] * tier.h, width: 40 / view.s, height: 40 / view.s, transform: "translate(-50%, -50%)" }}
          onClick={() => { if (!gesture.current.moved) pick(i); }} />)}
      </div>
      {current && !current.at && <p className="absolute inset-x-0 top-3 text-center text-xs text-muted-foreground">This one grows on a bigger tree. You can still start it below.</p>}
    </div>

    <div className="shrink-0 pb-[max(12px,env(safe-area-inset-bottom))] pt-2">
      <div ref={strip} onScroll={onStripScroll} className="flex snap-x snap-mandatory gap-3 overflow-x-auto px-[11%] pb-1 [scrollbar-width:none]">
        {spots.map((s, i) => <div key={s.key} className={`w-[78%] shrink-0 snap-center rounded-lg border p-4 transition-colors ${i === sel ? "border-moss bg-card" : "border-border bg-card/60"}`} onClick={() => i !== sel && pick(i)}>
          {s.today && <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-primary">Recommended today</p>}
          <p className="text-xs" style={{ color: MARK[s.kind].ring }}>{s.subtitle}</p>
          <p className="mt-1 break-words font-medium">{s.title}</p>
          {i === sel ? <>
            <p className="mt-1 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{s.description}</p>
            {s.action && <Button className="mt-3 min-h-11 w-full" onClick={(e) => { e.stopPropagation(); void navigate({ to: s.action!.to, search: s.action!.search as never }); }}>{s.startLabel}</Button>}
          </> : <p className="mt-1 text-xs text-muted-foreground">Tap to see it on the tree</p>}
        </div>)}
        {!spots.length && <p className="px-4 text-sm text-muted-foreground">Nothing to do yet. Play a few games and come back.</p>}
      </div>
      <p className="mt-2 text-center text-xs text-muted-foreground">{spots.length ? `${sel + 1} of ${spots.length} · swipe for more` : ""}</p>
    </div>
  </div>;
}
