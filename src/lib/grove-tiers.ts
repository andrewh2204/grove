import { TAGS } from "@/lib/grove";
import type { TreeSummary } from "./grove-tree-summary";

/**
 * Grove's tree art comes in six tiers. The player moves up a tier as they earn growth points
 * (lines grown + diseases treated), never down. Each tier picture has fixed "slots" where clickable
 * things can sit; only slots that are needed light up. Coordinates are fractions of the picture.
 */
export interface Tier { n: number; name: string; at: number; src: string; w: number; h: number; ground: number; /** [x, y, angle in degrees, length as a fraction of width] for real leaves in the art */ leaf: number[][]; root: number[][]; sky: number[][] }
export const TIERS: Tier[] = [
  { n: 1, name: "Seedling", at: 0, src: "/tree-tier-1.webp", w: 1066, h: 1056, ground: 0.66,
    leaf: [[0.4747, 0.4429, 172, 0.0161], [0.5699, 0.4789, 254, 0.0277], [0.5164, 0.4151, 194, 0.027], [0.5174, 0.4628, 210, 0.0105], [0.4731, 0.4703, 250, 0.0146]],
    root: [[0.453, 0.702], [0.47, 0.743], [0.459, 0.709], [0.558, 0.709], [0.394, 0.746], [0.619, 0.754], [0.429, 0.689], [0.588, 0.689]],
    sky: [[0.07, 0.51], [0.07, 0.085], [0.323, 0.368], [0.475, 0.05], [0.626, 0.333], [0.879, 0.262], [0.93, 0.51], [0.93, 0.05]] },
  { n: 2, name: "Sapling", at: 3, src: "/tree-tier-2.webp", w: 1066, h: 1056, ground: 0.81,
    leaf: [[0.5602, 0.4784, 137, 0.0135], [0.38, 0.5036, 263, 0.0186], [0.4642, 0.4269, 181, 0.0144], [0.5334, 0.4035, 197, 0.0215], [0.6122, 0.5188, 174, 0.0118], [0.4415, 0.4838, -65, 0.014], [0.6153, 0.4547, 246, 0.0205], [0.496, 0.4603, 190, 0.0135], [0.4231, 0.4378, -68, 0.0223], [0.5943, 0.4873, -80, 0.0191], [0.5367, 0.4521, 244, 0.021], [0.5119, 0.4374, -53, 0.0178]],
    root: [[0.626, 0.847], [0.439, 0.858], [0.539, 0.858], [0.374, 0.909], [0.598, 0.899], [0.408, 0.839], [0.568, 0.839], [0.478, 0.908]],
    sky: [[0.07, 0.66], [0.07, 0.191], [0.272, 0.425], [0.475, 0.05], [0.626, 0.332], [0.626, 0.66], [0.93, 0.66], [0.93, 0.144]] },
  { n: 3, name: "Young tree", at: 8, src: "/tree-tier-3.webp", w: 1066, h: 841, ground: 0.78,
    leaf: [[0.2423, 0.3527, 260, 0.0146], [0.803, 0.3461, -85, 0.0187], [0.5168, 0.0798, 225, 0.021], [0.5265, 0.6133, 186, 0.0205], [0.5962, 0.3146, 215, 0.0145], [0.4165, 0.2697, 173, 0.0163], [0.3448, 0.5081, 207, 0.0128], [0.6838, 0.151, 208, 0.0154], [0.7192, 0.5045, 181, 0.0171], [0.3006, 0.1551, -75, 0.0105], [0.5226, 0.2117, 239, 0.015], [0.4013, 0.1281, 179, 0.0191], [0.7023, 0.3697, -84, 0.0159], [0.6018, 0.4438, 227, 0.0191], [0.3359, 0.3745, 181, 0.0153], [0.5901, 0.1424, 229, 0.0281], [0.2908, 0.2639, -79, 0.0167], [0.6942, 0.2624, 248, 0.0269], [0.2638, 0.4839, 236, 0.0217], [0.7554, 0.2892, 245, 0.0205], [0.3627, 0.2287, -53, 0.0267], [0.7586, 0.4024, -62, 0.0149]],
    root: [[0.504, 0.815], [0.456, 0.84], [0.539, 0.838], [0.525, 0.829], [0.622, 0.822], [0.46, 0.859], [0.692, 0.854], [0.494, 0.809]],
    sky: [[0.07, 0.63], [0.07, 0.228], [0.323, 0.05], [0.424, 0.63], [0.677, 0.541], [0.829, 0.05], [0.93, 0.63], [0.93, 0.318]] },
  { n: 4, name: "Growing tree", at: 16, src: "/tree-tier-4.webp", w: 1066, h: 1482, ground: 0.74,
    leaf: [[0.7301, 0.3642, -58, 0.0256], [0.1513, 0.4367, -72, 0.0204], [0.426, 0.2348, 145, 0.0225], [0.5239, 0.492, 227, 0.0162], [0.783, 0.5235, 196, 0.0186], [0.3606, 0.3833, -88, 0.0125], [0.2082, 0.2884, -59, 0.0171], [0.3072, 0.5236, 212, 0.0198], [0.6206, 0.2264, 233, 0.0139], [0.5466, 0.3497, -57, 0.0165], [0.8887, 0.4066, -78, 0.0227], [0.7389, 0.2654, 206, 0.0214], [0.3361, 0.2911, -68, 0.0254], [0.641, 0.4862, 234, 0.0207], [0.2229, 0.3669, 165, 0.0174], [0.2029, 0.5058, 233, 0.027], [0.5177, 0.1972, 156, 0.0107], [0.8014, 0.445, 144, 0.0162], [0.5359, 0.2682, -63, 0.022], [0.6351, 0.2971, 260, 0.0159], [0.6391, 0.3677, 175, 0.0227], [0.2948, 0.4274, 186, 0.0194], [0.6951, 0.4345, 202, 0.0131], [0.4379, 0.2983, 166, 0.023], [0.8266, 0.3662, 238, 0.033], [0.2896, 0.3395, 147, 0.0283], [0.3721, 0.4963, -78, 0.015], [0.1533, 0.3855, 185, 0.0184], [0.2685, 0.4811, 167, 0.0213], [0.3563, 0.2373, 157, 0.0285]],
    root: [[0.37, 0.759], [0.581, 0.793], [0.466, 0.801], [0.453, 0.763], [0.487, 0.776], [0.553, 0.778], [0.349, 0.774], [0.45, 0.779]],
    sky: [[0.07, 0.59], [0.07, 0.216], [0.222, 0.05], [0.424, 0.59], [0.475, 0.05], [0.778, 0.05], [0.93, 0.59], [0.93, 0.216]] },
  { n: 5, name: "Full crown", at: 28, src: "/tree-tier-5.webp", w: 1066, h: 1272, ground: 0.6,
    leaf: [[0.18, 0.2132, -84, 0.0275], [0.8999, 0.299, -83, 0.0244], [0.571, 0.0557, -49, 0.0189], [0.5327, 0.4747, 161, 0.0195], [0.2607, 0.4512, 202, 0.0147], [0.6195, 0.2703, 215, 0.0112], [0.3489, 0.0803, -51, 0.0127], [0.7846, 0.446, 147, 0.0157], [0.3942, 0.2469, 239, 0.0141], [0.7557, 0.1173, 250, 0.0146], [0.1262, 0.3586, 248, 0.0225], [0.2707, 0.3247, 211, 0.0193], [0.5227, 0.1784, 248, 0.0237], [0.4171, 0.3663, 146, 0.0135], [0.7871, 0.2304, -52, 0.0157], [0.6316, 0.3844, 198, 0.0134], [0.6395, 0.1443, 155, 0.0119], [0.2846, 0.1723, 221, 0.0246], [0.4514, 0.0465, 197, 0.0227], [0.7654, 0.3205, 259, 0.0241], [0.419, 0.1604, 141, 0.0174], [0.1055, 0.2821, 90, 0.0097], [0.5211, 0.3979, 221, 0.0193], [0.3161, 0.3923, 141, 0.0134], [0.1736, 0.4208, 258, 0.0245], [0.2569, 0.2521, -57, 0.0132], [0.7021, 0.2296, 176, 0.0121], [0.5781, 0.3301, 198, 0.0258], [0.2704, 0.1051, 140, 0.0234], [0.8385, 0.3494, -56, 0.0173], [0.5193, 0.1032, 158, 0.0157], [0.6617, 0.3264, 241, 0.0163], [0.1781, 0.2903, 139, 0.0245], [0.3241, 0.2286, -59, 0.0232], [0.2404, 0.3933, 198, 0.0259], [0.8279, 0.2752, 158, 0.0199], [0.3534, 0.1505, 168, 0.0122], [0.7603, 0.173, 257, 0.0238], [0.6943, 0.097, 183, 0.0177], [0.7301, 0.4161, 228, 0.0173]],
    root: [[0.602, 0.63], [0.301, 0.643], [0.449, 0.704], [0.408, 0.619], [0.501, 0.633], [0.574, 0.698], [0.681, 0.656], [0.439, 0.662]],
    sky: [[0.07, 0.45], [0.07, 0.204], [0.07, 0.05], [0.272, 0.05], [0.677, 0.45], [0.778, 0.05], [0.93, 0.45], [0.93, 0.235]] },
  { n: 6, name: "Ancient tree", at: 45, src: "/tree-tier-6.webp", w: 2200, h: 1199, ground: 0.78,
    leaf: [[0.3899, 0.4604, 264, 0.0048], [0.9561, 0.3343, 228, 0.004], [0.6506, 0.0756, 199, 0.0085], [0.7208, 0.6219, -66, 0.0061], [0.147, 0.3367, -72, 0.0078], [0.4288, 0.0507, -58, 0.0053], [0.5888, 0.3905, 140, 0.0066], [0.8088, 0.1726, 270, 0.0064], [0.2685, 0.1346, 211, 0.0096], [0.2514, 0.5369, -80, 0.0064], [0.7763, 0.4038, 192, 0.0054], [0.5372, 0.1608, 202, 0.0078], [0.2753, 0.3425, -57, 0.0055], [0.457, 0.3051, -48, 0.0049], [0.6872, 0.2563, 247, 0.0058], [0.4731, 0.5744, 154, 0.0059], [0.3524, 0.2427, -62, 0.0065], [0.8625, 0.3147, -66, 0.0048], [0.6803, 0.4295, 233, 0.0062], [0.6342, 0.5985, -62, 0.0083], [0.1644, 0.5379, -55, 0.0059], [0.3151, 0.6435, 254, 0.0059], [0.3481, 0.0964, 152, 0.005], [0.4946, 0.4307, 190, 0.004], [0.7267, 0.1382, -47, 0.0052], [0.6046, 0.2555, 267, 0.008], [0.2274, 0.2444, 246, 0.005], [0.7576, 0.2697, 216, 0.0044], [0.2082, 0.4347, 171, 0.0086], [0.4991, 0.0511, 170, 0.0053], [0.3162, 0.4454, -72, 0.0087], [0.4212, 0.1751, -81, 0.0068], [0.5853, 0.0593, 211, 0.0084], [0.5359, 0.3235, 162, 0.0058], [0.3493, 0.353, 175, 0.0057], [0.7345, 0.4824, 223, 0.0069], [0.4021, 0.5649, 153, 0.0033], [0.4802, 0.152, 141, 0.0053], [0.6363, 0.4916, 201, 0.0054], [0.7254, 0.3509, 139, 0.007], [0.2013, 0.335, -54, 0.0047], [0.3217, 0.5472, 242, 0.0065], [0.4075, 0.2782, 141, 0.0071], [0.6359, 0.1804, -89, 0.0051], [0.6855, 0.5226, 216, 0.0073], [0.3017, 0.2052, 161, 0.0057], [0.8089, 0.3343, 248, 0.0076], [0.5843, 0.1491, 181, 0.0048]],
    root: [[0.424, 0.863], [0.872, 0.9], [0.118, 0.884], [0.637, 0.998], [0.272, 0.951], [0.733, 0.8], [0.559, 0.8], [0.212, 0.816]],
    sky: [[0.07, 0.496], [0.07, 0.184], [0.222, 0.05], [0.728, 0.05], [0.829, 0.452], [0.829, 0.139], [0.93, 0.63], [0.93, 0.228]] },
];

/** Growth points: lines grown (not just "already known") plus diseases treated. */
export function growthPoints(tree: TreeSummary, weedsPulled: number): number {
  let grown = 0;
  for (const c of ["w", "b"] as const) for (const br of tree.branches[c]) for (const l of br.lines) if ((l.status === "leaf" || l.status === "dry") && !l.known) grown++;
  return grown + weedsPulled;
}
export function tierFor(points: number): { tier: Tier; next: Tier | null; toNext: number } {
  let i = 0; while (i + 1 < TIERS.length && points >= TIERS[i + 1]!.at) i++;
  const next = TIERS[i + 1] ?? null;
  return { tier: TIERS[i]!, next, toNext: next ? next.at - points : 0 };
}

export type SpotKind = "bud" | "leaf" | "dry" | "known" | "weed" | "root" | "fruit";
export interface Spot {
  key: string;
  kind: SpotKind;
  title: string;
  subtitle: string;
  description: string;
  /** Where Start goes; null when there's nothing to start. */
  action: { to: "/train" | "/games"; search: Record<string, string | number> } | null;
  startLabel: string;
  /** Part of today's recommended plan. */
  today?: boolean;
  /** Position on the tier picture (fractions), or null if this tier has no free slot for it. */
  at: [number, number] | null;
  /** For leaves: the angle (degrees) and length (fraction of width) of the painted leaf it sits on. */
  shape?: [number, number];
}

const ROOT_TAGS: Record<string, string[]> = { safety: ["hung", "pawn"], tactics: ["missedWin"], mates: ["missedMate", "allowedMate"], clock: ["lowTime"] };

/**
 * Everything clickable on the tree, most useful first, each given a slot on this tier if one is free.
 * White's lines take slots on the left half, Black's on the right, like the tree's two sides.
 */
export function treeSpots(tree: TreeSummary, tier: Tier, today: { lineIds?: string[]; lineId?: string; tag?: string }[] = []): Spot[] {
  const spots: Spot[] = [];
  const todayLines = new Set(today.flatMap((s) => [...(s.lineIds ?? []), ...(s.lineId ? [s.lineId] : [])]));
  const lines: (Spot & { color: "w" | "b"; rank: number })[] = [];
  for (const color of ["w", "b"] as const) for (const br of tree.branches[color]) {
    if (br.locked) continue;
    for (const l of br.lines) {
      if (l.status === "closed") continue;
      const kind: SpotKind = l.known ? "known" : l.status;
      const info = (tree.lines as Record<string, any>)[l.id];
      const sub = kind === "known" ? "You already play this · confirm it" : kind === "dry" ? "Grown leaf · due for review" : kind === "leaf" ? "Grown leaf" : "Bud · ready to learn";
      const rank = todayLines.has(l.id) ? 0 : kind === "dry" || kind === "known" ? 1 : kind === "bud" ? 2 : 4;
      lines.push({ today: todayLines.has(l.id), key: `line:${l.id}`, kind, title: l.name, subtitle: `${sub} · ${color === "w" ? "White" : "Black"}`, description: info?.idea ?? `A line on your ${br.name} branch.`,
        action: { to: "/train", search: { line: l.id } }, startLabel: kind === "bud" ? "Learn it" : "Practice", at: null, color, rank });
    }
  }
  lines.sort((a, b) => a.rank - b.rank);
  const todayTags = new Set(today.map((s) => s.tag).filter(Boolean));
  const weeds: Spot[] = tree.weeds.slice(0, 4).map((w) => ({ today: todayTags.has(w.tag), key: `weed:${w.tag}`, kind: "weed", title: w.name, subtitle: `Disease · ${w.count} times in your games`, description: w.tip,
    action: { to: "/train", search: { weed: w.tag } }, startLabel: "Treat it", at: null }));
  const roots: Spot[] = tree.roots.map((r) => {
    const tag = (ROOT_TAGS[r.key] ?? []).find((t) => tree.weeds.some((w) => w.tag === t));
    const health = r.health === "unknown" ? "Not read yet" : r.health === "healthy" ? "Healthy" : "Needs care";
    return { key: `root:${r.key}`, kind: "root", title: r.label, subtitle: `Root · ${health}`,
      description: r.health === "unknown" ? "Read a few games and this root shows its health." : `${r.perGame.toFixed(2)} slips per game.${tag ? ` ${(TAGS as any)[tag]?.tip ?? ""}` : ""}`,
      action: tag && r.health === "needs care" ? { to: "/train", search: { weed: tag } } : null, startLabel: "Strengthen it", at: null };
  });
  const fruit: Spot[] = tree.fruit.slice(0, 5).map((f) => ({ key: `fruit:${f.gameId}:${f.ply}`, kind: "fruit", title: "A star in your sky", subtitle: `Brilliant move${f.date ? ` · ${f.date}` : ""}`,
    description: "A move where you gave up material for something better. Every brilliant move you play adds a star.", action: { to: "/games", search: { id: f.gameId, ply: f.ply + 1 } }, startLabel: "See it", at: null }));

  // Slots: left/right halves of the leaf slots for White/Black lines; brilliant moves are stars in the sky.
  const leafSlots = [...tier.leaf];
  const fruitSlots = tier.sky;
  const left = leafSlots.filter((p) => p[0]! < 0.5), right = leafSlots.filter((p) => p[0]! >= 0.5);
  for (const l of lines) {
    const pool = l.color === "w" ? (left.length ? left : right) : (right.length ? right : left);
    const p = pool.shift(); if (p) { l.at = [p[0]!, p[1]!]; if (p.length >= 4) l.shape = [p[2]!, p[3]!]; }
  }
  fruit.forEach((f, i) => { const p = fruitSlots[i]; if (p) f.at = [p[0]!, p[1]!]; });
  // Root slots: the first four hold the skills (roots), the rest hold diseases as dark blight on the roots.
  roots.forEach((r, i) => { const p = tier.root[i]; if (p) r.at = [p[0]!, p[1]!]; });
  weeds.forEach((w, i) => { const p = tier.root[4 + i]; if (p) w.at = [p[0]!, p[1]!]; });

  const ordered = [...lines.filter((l) => l.rank <= 1), ...weeds, ...lines.filter((l) => l.rank === 2), ...roots, ...fruit, ...lines.filter((l) => l.rank > 2)];
  // Today's recommended steps lead the list, in the plan's order.
  const order = (sp: Spot) => sp.today ? today.findIndex((t) => (sp.key === `weed:${t.tag}`) || [...(t.lineIds ?? []), ...(t.lineId ? [t.lineId] : [])].some((id) => sp.key === `line:${id}`)) : 99;
  spots.push(...ordered.map((sp, i) => ({ sp, i })).sort((a, b) => order(a.sp) - order(b.sp) || a.i - b.i).map((x) => x.sp));
  return spots.map(({ ...s }) => { const { color: _c, rank: _r, ...rest } = s as any; return rest as Spot; });
}
