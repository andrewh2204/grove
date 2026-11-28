import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent, type WheelEvent as RWheelEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Spot, Tier } from "@/lib/grove-tiers";

// Marker looks per kind. Colour is never the only signal: each card also says what it is.
const MARK: Record<Spot["kind"], { fill: string; ring: string; label: string }> = {
  bud: { fill: "transparent", ring: "#9AFBE6", label: "Bud" },
  leaf: { fill: "#4FE08A", ring: "#4FE08A", label: "Leaf" },
  dry: { fill: "#C9A86A", ring: "#C9A86A", label: "Dry leaf" },
  known: { fill: "transparent", ring: "#F2C14E", label: "Known line" },
  weed: { fill: "#E07A4F", ring: "#E07A4F", label: "Weed" },
  root: { fill: "transparent", ring: "#E07A4F", label: "Root" },
  fruit: { fill: "#F2C14E", ring: "#F2C14E", label: "Star" },
};

type View = { x: number; y: number; s: number };

/**
 * Full-screen tree: drag to move, pinch or scroll to zoom. The strip at the bottom lists every
 * clickable thing on the tree; scrolling it flies the view to that spot, and tapping a spot on the
 * tree scrolls the strip to its card. Each card has a short description and one Start button.
 */
export function TreeExplorer({ tier, spots, header, onClose }: { tier: Tier; spots: Spot[]; header: string; onClose: () => void }) {
  const navigate = useNavigate();
  const stage = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState<View>({ x: 0, y: 0, s: 1 });
  const [animate, setAnimate] = useState(false);
  const [sel, setSel] = useState(0);
  const fit = size.w ? Math.min(size.w / tier.w, size.h / tier.h) : 1;
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ moved: boolean; start?: { x: number; y: number; view: View; dist?: number; mid?: { x: number; y: number } } }>({ moved: false });
  const fromStrip = useRef(false);

  useLayoutEffect(() => {
    const el = stage.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el); return () => ro.disconnect();
  }, []);

  const clamp = useCallback((v: View): View => {
    const s = Math.min(Math.max(v.s, fit * 0.9), fit * 7);
    // keep at least a third of the picture on screen
    const minX = size.w * 0.33 - tier.w * s, maxX = size.w * 0.67;
    const minY = size.h * 0.33 - tier.h * s, maxY = size.h * 0.67;
    return { s, x: Math.min(maxX, Math.max(minX, v.x)), y: Math.min(maxY, Math.max(minY, v.y)) };
  }, [fit, size, tier]);

  const home = useCallback((): View => ({ s: fit, x: (size.w - tier.w * fit) / 2, y: (size.h - tier.h * fit) / 2 }), [fit, size, tier]);
  const flyTo = useCallback((spot: Spot | undefined) => {
    setAnimate(true);
    if (!spot?.at) setView(home());
    else {
      const s = Math.max(fit * 2.4, Math.min(view.s, fit * 4));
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

  const marker = 30 / view.s; // markers keep the same size on screen at any zoom
  const current = spots[sel];

  return <div className="fixed inset-0 z-[60] flex flex-col bg-[#0B141C]" role="dialog" aria-label="Your tree">
    <div className="flex h-14 shrink-0 items-center justify-between gap-3 px-4">
      <p className="min-w-0 truncate text-sm text-muted-foreground">{header}</p>
      <Button variant="ghost" size="icon" className="size-11" aria-label="Close tree" onClick={onClose}><X /></Button>
    </div>

    <div ref={stage} className="relative flex-1 touch-none overflow-hidden" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up} onWheel={wheel}>
      <div className="absolute left-0 top-0 origin-top-left" style={{ width: tier.w, height: tier.h, transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})`, transition: animate ? "transform 450ms cubic-bezier(0.2,0.7,0.2,1)" : "none" }}>
        <img src={tier.src} alt="" width={tier.w} height={tier.h} draggable={false} className="pointer-events-none block select-none" />
        {spots.map((s, i) => s.at && <button key={s.key} aria-label={`${MARK[s.kind].label}: ${s.title}`}
          className="absolute rounded-full"
          style={{ left: s.at[0] * tier.w, top: s.at[1] * tier.h, width: marker * 1.6, height: marker * 1.6, transform: "translate(-50%, -50%)" }}
          onClick={() => { if (!gesture.current.moved) pick(i); }}>
          {s.kind === "fruit"
            ? <span className="absolute inset-[12%]" style={{ background: "#F2C14E", clipPath: "polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)", filter: `drop-shadow(0 0 ${8 / view.s}px #F2C14E)` }} />
            : <span className="absolute inset-[22%] rounded-full" style={{ background: MARK[s.kind].fill, border: `${2.5 / view.s}px solid ${MARK[s.kind].ring}`, boxShadow: `0 0 ${12 / view.s}px ${MARK[s.kind].ring}`, opacity: i === sel ? 1 : 0.85 }} />}
          {i === sel && <span className="absolute inset-0 animate-ping rounded-full motion-reduce:animate-none" style={{ border: `${2 / view.s}px solid ${MARK[s.kind].ring}` }} />}
        </button>)}
      </div>
      {current && !current.at && <p className="absolute inset-x-0 top-3 text-center text-xs text-muted-foreground">This one grows on a bigger tree. You can still start it below.</p>}
    </div>

    <div className="shrink-0 pb-[max(12px,env(safe-area-inset-bottom))] pt-2">
      <div ref={strip} onScroll={onStripScroll} className="flex snap-x snap-mandatory gap-3 overflow-x-auto px-[11%] pb-1 [scrollbar-width:none]">
        {spots.map((s, i) => <div key={s.key} className={`w-[78%] shrink-0 snap-center rounded-lg border p-4 transition-colors ${i === sel ? "border-moss bg-card" : "border-border bg-card/60"}`} onClick={() => i !== sel && pick(i)}>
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
