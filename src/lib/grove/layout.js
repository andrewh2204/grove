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
  const trunkH = H * (0.27 + age * 0.04);
  const forkY = ground - trunkH;
  const lean = (rnd() - 0.5) * W * 0.03;
  const bw = W * (0.055 + age * 0.03), tw = bw * 0.6;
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
    const ang = Math.PI / 2 - dir * (1.05 - k * 0.35) + (rnd() - 0.5) * 0.12;
    const c = limb(from, ang, W * (0.15 + k * 0.05) * (0.9 + rnd() * 0.2), dir * (0.18 + k * 0.06));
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
    const S = { x: fx + dir * tw * 0.1, y: forkY + 6 * s }, E = { x: ccx + dir * rx * 0.6, y: cy + ry * 0.05 };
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


  // ---- Decoration (no data): fine branches, roots, strands and specks that thicken with age. ----
  // Everything below only makes the tree look alive; taps use the data shapes above.
  const twigs = [], rootlets = [], strands = [], sparks = [], motes = [];
  const seg = (P, ang, len) => {
    const bend = (rnd() - 0.5) * 0.5;
    const E = { x: P.x + Math.cos(ang) * len, y: P.y + Math.sin(ang) * len };
    const M = { x: (P.x + E.x) / 2 + Math.cos(ang + Math.PI / 2) * len * bend * 0.3, y: (P.y + E.y) / 2 + Math.sin(ang + Math.PI / 2) * len * bend * 0.3 };
    return { E, d: `M${f1(P.x)} ${f1(P.y)} Q${f1(M.x)} ${f1(M.y)} ${f1(E.x)} ${f1(E.y)}` };
  };
  // Recursive split: up = true keeps growth heading skyward (branches), false heads down (roots).
  const grow = (out, P, ang, len, w, depth, up, tipLeaves) => {
    if (depth <= 0 || len < 3 * s || w < 0.35 * s) { if (tipLeaves && rnd() < 0.85) tipLeaves.push({ x: f1(P.x), y: f1(P.y), angle: Math.round(ang * 180 / Math.PI + (rnd() - 0.5) * 70) }); return; }
    const { E, d } = seg(P, ang, len); out.push({ d, w: f1(w) });
    const kids = rnd() < 0.8 ? 2 : 3;
    for (let k = 0; k < kids; k++) {
      let a = ang + (k - (kids - 1) / 2) * (0.6 + rnd() * 0.3) + (rnd() - 0.5) * 0.25;
      if (up) a = a * 0.85 + (-Math.PI / 2) * 0.15; else a = a * 0.9 + (Math.PI / 2) * 0.1;
      grow(out, E, a, len * (0.68 + rnd() * 0.12), w * 0.62, depth - 1, up, tipLeaves);
    }
  };
  const tipLeaves = [];
  const density = 0.35 + age * 0.65; // seedling sparse, mature dense
  const depthUp = 2 + Math.round(age * 1.5);
  // Side branches off every opening limb and the leader: wide, open forks rather than brooms.
  const curveOf = (d) => { const n = d.match(/-?\d+(\.\d+)?/g).map(Number); return n.length >= 8 ? [{ x: n[0], y: n[1] }, { x: n[2], y: n[3] }, { x: n[4], y: n[5] }, { x: n[6], y: n[7] }] : null; };
  const sideShoots = (c, count, scaleLen, w) => {
    for (let i = 0; i < count; i++) {
      const t = 0.3 + ((i + 0.5) / count) * 0.7, P = bez(...c, t), tn = bezTan(...c, t);
      const a = Math.atan2(tn.y, tn.x) + (i % 2 ? 1 : -1) * (0.55 + rnd() * 0.35);
      grow(twigs, P, a, scaleLen * (0.8 + rnd() * 0.4), w, depthUp, true, tipLeaves);
    }
    // the limb itself forks at its tip
    const E = c[3], tn = bezTan(...c, 1), a0 = Math.atan2(tn.y, tn.x);
    grow(twigs, E, a0 - 0.35, scaleLen * 0.9, w, depthUp, true, tipLeaves);
    grow(twigs, E, a0 + 0.35, scaleLen * 0.9, w, depthUp, true, tipLeaves);
  };
  for (const b of branches.filter((x) => !x.locked)) { const c = curveOf(b.d); if (c) sideShoots(c, Math.round(2 + density * 2), 15 * s * (0.7 + density * 0.5), 1.5 * s); }
  // A wandering centre limb so the middle of the crown isn't empty.
  { const lead = limb({ x: fx, y: forkY + 4 * s }, -Math.PI / 2 + (rnd() - 0.5) * 0.25, (forkY - cy + ry * 0.55), (rnd() < 0.5 ? -1 : 1) * (0.18 + rnd() * 0.1));
    limbs.push({ d: cd(lead), fill: taper(lead, tw * 0.5, 1.2 * s), deco: true });
    sideShoots(lead, Math.round(2 + density * 3), 14 * s * (0.7 + density * 0.5), 1.4 * s); }
  // Filler limbs reach the crown edge between the opening limbs, so the crown reads as a dome.
  const fills = Math.round(3 + density * 6);
  for (let i = 0; i < fills; i++) {
    const deg = 15 + (i + 0.5) / fills * 150 + (rnd() - 0.5) * 10;
    const dirF = deg > 90 ? -1 : 1;
    const bo = boughs.find((x) => x.color === (dirF < 0 ? 'w' : 'b')); const bc2 = bo && curveOf(bo.d); if (!bc2) continue;
    const base = bez(...bc2, 0.12 + rnd() * 0.55), end = onCrown(deg, 0.75 + rnd() * 0.2);
    const c = arc(base, end, 0.22 + rnd() * 0.1);
    limbs.push({ d: cd(c), fill: taper(c, 2.2 * s, 0.7 * s), deco: true });
    sideShoots(c, Math.round(1 + density * 2), 12 * s * (0.7 + density * 0.5), 1.1 * s);
  }
  // Decorative leaves at twig tips (capped so phones stay fast).
  const decoLeaves = tipLeaves.slice(0, Math.round(40 + density * 140));
  // Fibrous roots spreading under the ground.
  const nRoots = Math.round(4 + density * 4);
  for (let i = 0; i < nRoots; i++) {
    const side = i % 2 ? 1 : -1, P = { x: cx + side * bw * (0.1 + rnd() * 0.45), y: ground };
    const a = Math.PI / 2 - side * (0.9 + rnd() * 0.55);
    grow(rootlets, P, a, (16 + rnd() * 12) * s * (0.7 + density * 0.5), 2.2 * s, 3 + Math.round(age * 1.5), false, null);
  }
  // The trunk is a few strands twisting round each other.
  const nStr = 3 + Math.round(age * 2);
  for (let i = 0; i < nStr; i++) {
    const ph = (i / nStr) * Math.PI * 2, pts = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12, y = ground - trunkH * t, half = (bw * (1 - t) + tw * t) * 0.42;
      pts.push({ x: cx + lean * t + Math.sin(ph + t * 2.2) * half * 0.8, y });
    }
    let d = `M${f1(pts[0].x)} ${f1(pts[0].y)}`;
    for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k]; d += ` Q${f1(a.x)} ${f1(a.y)} ${f1((a.x + b.x) / 2)} ${f1((a.y + b.y) / 2)}`; }
    strands.push({ d, w: f1((1 + rnd() * 0.8) * s) });
  }
  // Glowing sparks along the wood, specks floating in the air.
  for (let i = 0; i < Math.round(6 + density * 18); i++) {
    const tw3 = twigs[Math.floor(rnd() * twigs.length)]; if (!tw3) break;
    const n2 = tw3.d.match(/-?\d+(\.\d+)?/g).map(Number);
    sparks.push({ x: n2[4], y: n2[5], r: f1((0.8 + rnd() * 1.4) * s) });
  }
  for (let i = 0; i < 28; i++) motes.push({ x: f1(rnd() * W), y: f1(rnd() * ground * 0.95), r: f1((0.4 + rnd() * 1.1) * s), o: f1(0.15 + rnd() * 0.35) });

  // Young trees are drawn smaller and grow toward full size (apply as a scale around cx, ground).
  const growScale = f1(0.6 + age * 0.4) ;
  return { width: W, height: H, ground: f1(ground), cx: f1(cx), growScale, scale: s, trunk, roots, boughs, limbs, canopy, branches, leaves, weeds, fruit, twigs, decoLeaves, rootlets, strands, sparks, motes };
}
