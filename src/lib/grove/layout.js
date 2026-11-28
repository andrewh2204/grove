// Geometry for drawing a player's tree as SVG. Pure math, no DOM.
// The same tree + size + seed always gives the same picture.
//
// treeLayout(tree, { width, height, seed }) returns:
// {
//   width, height, ground, scale,
//   trunk:   { d, x, y, w, h, rings: [{ d }] }       filled shape + faint bark rings
//   roots:   [{ key, health, d, fill }]              d = centre line (for tap areas), fill = tapered shape
//   boughs:  [{ color, d, fill }]                    the two main limbs (White left, Black right)
//   limbs:   [{ d, fill }]                           extra unlabelled limbs (crown fill)
//   canopy:  [{ x, y, r, o }]                        soft foliage blobs, drawn behind everything; o = opacity
//   branches:[{ id, color, name, locked, opensAt, d, fill, width, labelX, labelY, showLabel, anchor }]
//   leaves:  [{ lineId, branchId, status, x, y, angle, stem }]   angle in degrees; stem = short path to the twig
//   weeds:   [{ tag, x, y }]
//   fruit:   [{ gameId, ply, x, y, stem }]
// }
// Shape paths in `fill` are closed and meant to be filled (no stroke needed).

function seeded(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const f1 = (n) => Math.round(n * 10) / 10;

// Cubic bezier helpers.
function bez(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return { x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
           y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y };
}
function bezTan(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const x = 3 * u * u * (p1.x - p0.x) + 6 * u * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x);
  const y = 3 * u * u * (p1.y - p0.y) + 6 * u * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y);
  const l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l };
}
const cd = (c) => `M${f1(c[0].x)} ${f1(c[0].y)} C${f1(c[1].x)} ${f1(c[1].y)} ${f1(c[2].x)} ${f1(c[2].y)} ${f1(c[3].x)} ${f1(c[3].y)}`;

// A closed, tapered ribbon along a cubic curve: width w0 at the start, w1 at the end, rounded tip.
function taper(c, w0, w1, steps = 14) {
  const L = [], R = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, p = bez(...c, t), n = bezTan(...c, t), w = (w0 + (w1 - w0) * Math.pow(t, 0.8)) / 2;
    L.push({ x: p.x - n.y * w, y: p.y + n.x * w }); R.push({ x: p.x + n.y * w, y: p.y - n.x * w });
  }
  const end = bez(...c, 1), tn = bezTan(...c, 1), r = w1 / 2;
  let d = `M${f1(L[0].x)} ${f1(L[0].y)}`;
  for (const p of L.slice(1)) d += ` L${f1(p.x)} ${f1(p.y)}`;
  d += ` Q${f1(end.x + tn.x * r * 1.6)} ${f1(end.y + tn.y * r * 1.6)} ${f1(R[steps].x)} ${f1(R[steps].y)}`;
  for (const p of R.slice(0, -1).reverse()) d += ` L${f1(p.x)} ${f1(p.y)}`;
  return d + 'Z';
}

// A curve that leaves `from` at angle `ang` (radians), bends by `bend`, length `len`.
function limb(from, ang, len, bend) {
  const a2 = ang + bend, a3 = ang + bend * 1.6;
  const p1 = { x: from.x + Math.cos(ang) * len * 0.35, y: from.y + Math.sin(ang) * len * 0.35 };
  const p2 = { x: p1.x + Math.cos(a2) * len * 0.35, y: p1.y + Math.sin(a2) * len * 0.35 };
  const p3 = { x: p2.x + Math.cos(a3) * len * 0.33, y: p2.y + Math.sin(a3) * len * 0.33 };
  return [from, p1, p2, p3];
}

export function treeLayout(tree, { width = 360, height = 480, seed = 'grove' } = {}) {
  const rnd = seeded(String(seed));
  const W = width, H = height, s = W / 360; // s scales strokes and leaves to the screen
  const cx = W / 2, ground = H * 0.8;
  const rings = Math.max(0, tree.rings || 0), age = Math.min(rings, 12) / 12; // 0 = seedling, 1 = mature

  // Trunk: tapered, slightly leaning, flared at the base.
  const trunkH = H * (0.22 + age * 0.06);
  const forkY = ground - trunkH;
  const lean = (rnd() - 0.5) * W * 0.03;
  const bw = W * (0.075 + age * 0.03), tw = bw * 0.62;
  const fx = cx + lean;
  const trunkD = [
    `M${f1(cx - bw * 0.95)} ${f1(ground)}`,
    `C${f1(cx - bw * 0.55)} ${f1(ground - trunkH * 0.08)} ${f1(cx - bw * 0.5)} ${f1(ground - trunkH * 0.3)} ${f1(cx - bw * 0.48 + lean * 0.4)} ${f1(ground - trunkH * 0.5)}`,
    `C${f1(cx - bw * 0.42 + lean * 0.7)} ${f1(ground - trunkH * 0.75)} ${f1(fx - tw * 0.55)} ${f1(forkY + trunkH * 0.12)} ${f1(fx - tw * 0.5)} ${f1(forkY)}`,
    `L${f1(fx + tw * 0.5)} ${f1(forkY)}`,
    `C${f1(fx + tw * 0.55)} ${f1(forkY + trunkH * 0.12)} ${f1(cx + bw * 0.42 + lean * 0.7)} ${f1(ground - trunkH * 0.75)} ${f1(cx + bw * 0.48 + lean * 0.4)} ${f1(ground - trunkH * 0.5)}`,
    `C${f1(cx + bw * 0.5)} ${f1(ground - trunkH * 0.3)} ${f1(cx + bw * 0.55)} ${f1(ground - trunkH * 0.08)} ${f1(cx + bw * 0.95)} ${f1(ground)}`,
    'Z'].join(' ');
  // Growth rings show as short, faint bark marks alternating sides.
  const ringMarks = Array.from({ length: Math.min(rings, 14) }, (_, i) => {
    const t = (i + 1) / (Math.min(rings, 14) + 1), y = ground - trunkH * t;
    const half = (bw * (1 - t) + tw * t) * 0.32, x = cx + lean * t + (i % 2 ? half * 0.35 : -half * 0.35);
    return { y: f1(y), d: `M${f1(x - half * 0.55)} ${f1(y)} q${f1(half * 0.55)} ${f1(-3 * s)} ${f1(half * 1.1)} 0` };
  });
  const trunk = { d: trunkD, x: f1(cx - bw / 2), y: f1(forkY), w: f1(bw), h: f1(trunkH), rings: ringMarks.map((r) => r.y), marks: ringMarks.map((r) => r.d) };

  // Roots: tapered, curling down and out from the flare.
  const roots = (tree.roots || []).map((r, i) => {
    const dir = i % 2 ? 1 : -1, k = Math.floor(i / 2);
    const from = { x: cx + dir * bw * (0.25 + k * 0.18), y: ground - 2 * s };
    const ang = Math.PI / 2 - dir * (0.95 - k * 0.38) + (rnd() - 0.5) * 0.15;
    const c = limb(from, ang, H * (0.12 + (k ? 0.05 : 0.02)) * (0.9 + rnd() * 0.2), dir * (0.28 + k * 0.1));
    return { key: r.key, health: r.health, d: cd(c), fill: taper(c, (9 - k * 2.5) * s, 1.4 * s) };
  });

  const boughs = [], limbs = [], branches = [], leaves = [], canopy = [];
  const leafy = (b) => b.lines.filter((l) => l.status === 'leaf').length;
  // The crown is an ellipse above the fork. Every opening reaches out to its edge, so the tree reads as a dome.
  const crownTop = H * 0.07;
  const ry = (forkY - crownTop) * 0.5, rx = W * 0.42, cy = crownTop + ry, ccx = cx + lean * 0.5;
  const onCrown = (deg, k) => ({ x: ccx + rx * k * Math.cos(deg * Math.PI / 180), y: cy - ry * k * Math.sin(deg * Math.PI / 180) });
  const arc = (S, E, liftK = 0.14) => {
    const dx = E.x - S.x, dy = E.y - S.y, lift = Math.hypot(dx, dy) * liftK;
    return [S, { x: S.x + dx * 0.3, y: S.y + dy * 0.3 - lift }, { x: S.x + dx * 0.72, y: S.y + dy * 0.72 - lift * 0.7 }, E];
  };
  canopy.push({ x: f1(ccx), y: f1(cy + ry * 0.1), r: f1(Math.min(rx, ry) * 1.15), o: 0.1 + age * 0.1 });

  for (const color of ['w', 'b']) {
    const dir = color === 'w' ? -1 : 1;
    const list = [...tree.branches[color]].sort((a, b) => (a.locked - b.locked) || ((a.opensAt || 0) - (b.opensAt || 0)));
    // Main bough: out of the fork, sideways, then up into the crown.
    const S = { x: fx + dir * tw * 0.1, y: forkY + 6 * s }, E = { x: ccx + dir * rx * 0.52, y: cy - ry * 0.2 };
    const bc = [S, { x: fx + dir * tw * 0.9, y: forkY - ry * 0.4 }, { x: E.x - dir * rx * 0.06, y: E.y + ry * 0.45 }, E];
    boughs.push({ color, d: cd(bc), fill: taper(bc, tw * 0.6, 3.4 * s) });

    const n = list.length;
    list.forEach((br, i) => {
      const k = n === 1 ? 0.45 : i / (n - 1);
      // Lowest opening reaches out sideways, the last one nearly straight up.
      const deg = 192 - k * 92 + (rnd() - 0.5) * 6;
      const base = bez(...bc, br.locked ? 0.97 : 0.32 + k * 0.6);
      let end = onCrown(dir < 0 ? deg : 180 - deg, 0.9 + rnd() * 0.06);
      if (br.locked) { // a short dashed sprout: a branch still waiting to grow
        const dx = end.x - base.x, dy = end.y - base.y, d = Math.hypot(dx, dy) || 1, L2 = W * 0.075;
        end = { x: base.x + dx / d * L2, y: base.y + dy / d * L2 };
      }
      const c = arc(base, end, br.locked ? 0.06 : 0.14);
      const w0 = br.locked ? 2 * s : (4.4 + Math.min(br.games || 0, 40) * 0.05) * s;
      branches.push({ id: br.id, color, name: br.name, locked: !!br.locked, opensAt: br.opensAt, d: cd(c),
        fill: br.locked ? null : taper(c, w0, 1.3 * s), width: f1(w0),
        labelX: f1(end.x), labelY: f1(end.y - 9 * s), anchor: 'middle', showLabel: false });
      if (br.locked) return;
      const len = Math.hypot(end.x - base.x, end.y - base.y);

      // A twig off the limb gives longer lines room.
      const twigs = [c];
      if (br.lines.length > 3) {
        const tp = bez(...c, 0.5), tt = bezTan(...c, 0.5);
        const ta = Math.atan2(tt.y, tt.x) - dir * 0.7; // bend towards the sky
        const tc = limb(tp, ta, len * 0.4, -dir * 0.15); twigs.push(tc);
        limbs.push({ d: cd(tc), fill: taper(tc, w0 * 0.55, 1 * s) });
      }
      // Lines become leaves along the outer part of the limb and twig.
      br.lines.forEach((l, q) => {
        const tw2 = twigs[q % twigs.length], slot = Math.floor(q / twigs.length), per = Math.ceil(br.lines.length / twigs.length);
        const tt = 1 - (slot / Math.max(1, per)) * 0.6;
        const p = bez(...tw2, tt), tn = bezTan(...tw2, tt);
        const side = q % 2 ? 1 : -1;
        const x = p.x - tn.y * side * 9 * s, y = p.y + tn.x * side * 9 * s;
        const a = Math.atan2(tn.y, tn.x) * 180 / Math.PI + side * 40;
        leaves.push({ lineId: l.id, branchId: br.id, status: l.status, known: !!l.known, x: f1(x), y: f1(y), angle: Math.round(a),
          stem: `M${f1(p.x)} ${f1(p.y)} L${f1(x)} ${f1(y)}` });
      });
      // Foliage thickens as lines are mastered.
      canopy.push({ x: f1(end.x), y: f1(end.y + 6 * s), r: f1((24 + leafy(br) * 5 + br.lines.length * 1.5) * s), o: 0.18 + Math.min(leafy(br), 6) * 0.03 });
    });
    // Only the nearest locked branch per side is labelled, kept inside its own half.
    const firstLocked = branches.find((b) => b.color === color && b.locked);
    if (firstLocked) {
      firstLocked.showLabel = true;
      const pad = 6 * s, half = 36 * s;
      const lo = dir < 0 ? pad + half : cx + 8 * s + half, hi = dir < 0 ? cx - 8 * s - half : W - pad - half;
      firstLocked.labelX = f1(Math.min(hi, Math.max(lo, firstLocked.labelX)));
      // Sit above this side's leaves so the label never covers them.
      const sideTop = Math.min(firstLocked.labelY, ...leaves.filter((l) => branches.find((b) => b.id === l.branchId)?.color === color).map((l) => l.y - 14 * s));
      firstLocked.labelY = f1(Math.max(13 * s, sideTop));
    }
  }

  // A leader up the middle fills the top of the crown.
  const lc = arc({ x: fx, y: forkY + 4 * s }, { x: ccx + (rnd() - 0.5) * 10 * s, y: cy - ry * (0.05 + age * 0.35) }, 0.04);
  limbs.push({ d: cd(lc), fill: taper(lc, tw * 0.42, 2.2 * s) });

  // Weeds sit on the ground, clear of the trunk, spread outward.
  const weedSlots = [-1, 1, -1, 1].map((d, i) => cx + d * (bw * 1.3 + 26 * s + Math.floor(i / 2) * 54 * s));
  const weeds = (tree.weeds || []).slice(0, 4).map((w, i) => ({ tag: w.tag, x: f1(Math.min(W - 14 * s, Math.max(14 * s, weedSlots[i]))), y: f1(ground) }));

  // Fruit hangs below unlocked limbs, at most one per limb.
  const open = branches.filter((b) => !b.locked);
  const fruit = (tree.fruit || []).slice(0, 5).map((f, i) => {
    const b = open[(i * 2 + (i >= open.length ? 1 : 0)) % Math.max(1, open.length)];
    if (!b) return { gameId: f.gameId, ply: f.ply, x: f1(fx), y: f1(forkY - 20 * s), stem: '' };
    const nums = b.d.match(/-?\d+(\.\d+)?/g).map(Number);
    const c = [{ x: nums[0], y: nums[1] }, { x: nums[2], y: nums[3] }, { x: nums[4], y: nums[5] }, { x: nums[6], y: nums[7] }];
    const p = bez(...c, 0.45 + (i % 2) * 0.2), drop = 13 * s;
    return { gameId: f.gameId, ply: f.ply, x: f1(p.x), y: f1(p.y + drop), stem: `M${f1(p.x)} ${f1(p.y)} q${f1(2 * s)} ${f1(drop * 0.5)} 0 ${f1(drop - 5 * s)}` };
  });

  return { width: W, height: H, ground: f1(ground), scale: s, trunk, roots, boughs, limbs, canopy, branches, leaves, weeds, fruit };
}
