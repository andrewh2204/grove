import { TAGS } from "@/lib/grove";
import type { TreeSummary } from "./grove-tree-summary";

/**
 * Grove's tree art comes in six tiers. The player moves up a tier as they earn growth points
 * (lines grown + weeds pulled), never down. Each tier picture has fixed "slots" where clickable
 * things can sit; only slots that are needed light up. Coordinates are fractions of the picture.
 */
export interface Tier { n: number; name: string; at: number; src: string; w: number; h: number; ground: number; leaf: number[][]; root: number[][]; sky: number[][] }
export const TIERS: Tier[] = [
  { n: 1, name: "Seedling", at: 0, src: "/tree-tier-1.webp", w: 1066, h: 1056, ground: 0.66,
    leaf: [[0.515, 0.413], [0.57, 0.477], [0.473, 0.467], [0.505, 0.479], [0.456, 0.44]],
    root: [[0.453, 0.702], [0.47, 0.743], [0.459, 0.709], [0.558, 0.709], [0.394, 0.746], [0.619, 0.754], [0.429, 0.689], [0.588, 0.689]],
    sky: [[0.07, 0.51], [0.07, 0.085], [0.323, 0.368], [0.475, 0.05], [0.626, 0.333], [0.879, 0.262], [0.93, 0.51], [0.93, 0.05]] },
  { n: 2, name: "Sapling", at: 3, src: "/tree-tier-2.webp", w: 1066, h: 1056, ground: 0.81,
    leaf: [[0.527, 0.645], [0.432, 0.422], [0.613, 0.453], [0.46, 0.57], [0.533, 0.402], [0.592, 0.536], [0.384, 0.487], [0.53, 0.477], [0.442, 0.483], [0.489, 0.428], [0.501, 0.572], [0.594, 0.486]],
    root: [[0.626, 0.847], [0.439, 0.858], [0.539, 0.858], [0.374, 0.909], [0.598, 0.899], [0.408, 0.839], [0.568, 0.839], [0.478, 0.908]],
    sky: [[0.07, 0.66], [0.07, 0.191], [0.272, 0.425], [0.475, 0.05], [0.626, 0.332], [0.626, 0.66], [0.93, 0.66], [0.93, 0.144]] },
  { n: 3, name: "Young tree", at: 8, src: "/tree-tier-3.webp", w: 1066, h: 841, ground: 0.78,
    leaf: [[0.496, 0.316], [0.793, 0.321], [0.226, 0.333], [0.506, 0.652], [0.586, 0.078], [0.383, 0.111], [0.655, 0.435], [0.363, 0.424], [0.665, 0.221], [0.374, 0.264], [0.464, 0.51], [0.264, 0.481], [0.271, 0.21], [0.599, 0.332], [0.491, 0.096], [0.447, 0.196], [0.582, 0.499], [0.442, 0.39], [0.549, 0.412], [0.714, 0.387], [0.733, 0.278], [0.529, 0.169]],
    root: [[0.504, 0.815], [0.456, 0.84], [0.539, 0.838], [0.525, 0.829], [0.622, 0.822], [0.46, 0.859], [0.692, 0.854], [0.494, 0.809]],
    sky: [[0.07, 0.63], [0.07, 0.228], [0.323, 0.05], [0.424, 0.63], [0.677, 0.541], [0.829, 0.05], [0.93, 0.63], [0.93, 0.318]] },
  { n: 4, name: "Growing tree", at: 16, src: "/tree-tier-4.webp", w: 1066, h: 1482, ground: 0.74,
    leaf: [[0.463, 0.526], [0.615, 0.212], [0.228, 0.293], [0.876, 0.389], [0.204, 0.503], [0.63, 0.398], [0.437, 0.299], [0.752, 0.306], [0.388, 0.413], [0.797, 0.489], [0.155, 0.399], [0.606, 0.518], [0.522, 0.442], [0.354, 0.235], [0.335, 0.489], [0.494, 0.227], [0.322, 0.338], [0.56, 0.335], [0.283, 0.412], [0.539, 0.575], [0.7, 0.472], [0.634, 0.288], [0.767, 0.372], [0.466, 0.36], [0.543, 0.277], [0.778, 0.435], [0.689, 0.335], [0.45, 0.459], [0.159, 0.452], [0.397, 0.351]],
    root: [[0.37, 0.759], [0.581, 0.793], [0.466, 0.801], [0.453, 0.763], [0.487, 0.776], [0.553, 0.778], [0.349, 0.774], [0.45, 0.779]],
    sky: [[0.07, 0.59], [0.07, 0.216], [0.222, 0.05], [0.424, 0.59], [0.475, 0.05], [0.778, 0.05], [0.93, 0.59], [0.93, 0.216]] },
  { n: 5, name: "Full crown", at: 28, src: "/tree-tier-5.webp", w: 1066, h: 1272, ground: 0.6,
    leaf: [[0.65, 0.338], [0.12, 0.271], [0.428, 0.08], [0.741, 0.121], [0.346, 0.374], [0.887, 0.276], [0.523, 0.467], [0.478, 0.237], [0.224, 0.137], [0.319, 0.242], [0.582, 0.081], [0.639, 0.217], [0.509, 0.348], [0.212, 0.377], [0.781, 0.335], [0.758, 0.221], [0.331, 0.084], [0.211, 0.285], [0.422, 0.322], [0.18, 0.212], [0.361, 0.173], [0.262, 0.436], [0.599, 0.438], [0.447, 0.447], [0.55, 0.211], [0.512, 0.057], [0.834, 0.225], [0.688, 0.17], [0.284, 0.171], [0.454, 0.387], [0.575, 0.367], [0.7, 0.379], [0.703, 0.254], [0.624, 0.288], [0.167, 0.324], [0.377, 0.226], [0.534, 0.112], [0.672, 0.121], [0.827, 0.275], [0.758, 0.172]],
    root: [[0.602, 0.63], [0.301, 0.643], [0.449, 0.704], [0.408, 0.619], [0.501, 0.633], [0.574, 0.698], [0.681, 0.656], [0.439, 0.662]],
    sky: [[0.07, 0.45], [0.07, 0.204], [0.07, 0.05], [0.272, 0.05], [0.677, 0.45], [0.778, 0.05], [0.93, 0.45], [0.93, 0.235]] },
  { n: 6, name: "Ancient tree", at: 45, src: "/tree-tier-6.webp", w: 2200, h: 1199, ground: 0.78,
    leaf: [[0.396, 0.306], [0.832, 0.307], [0.626, 0.052], [0.619, 0.522], [0.236, 0.471], [0.269, 0.131], [0.547, 0.284], [0.471, 0.526], [0.488, 0.023], [0.697, 0.274], [0.737, 0.542], [0.366, 0.483], [0.304, 0.303], [0.465, 0.209], [0.545, 0.448], [0.471, 0.364], [0.628, 0.349], [0.351, 0.203], [0.552, 0.08], [0.616, 0.181], [0.308, 0.557], [0.726, 0.381], [0.672, 0.428], [0.521, 0.175], [0.677, 0.548], [0.429, 0.45], [0.408, 0.182], [0.323, 0.09], [0.247, 0.367], [0.315, 0.444], [0.522, 0.554], [0.58, 0.377], [0.6, 0.276], [0.479, 0.11], [0.387, 0.402], [0.497, 0.276], [0.57, 0.204], [0.518, 0.355], [0.575, 0.554], [0.346, 0.338], [0.663, 0.215], [0.443, 0.282], [0.81, 0.233], [0.618, 0.429], [0.276, 0.475], [0.468, 0.454], [0.337, 0.267], [0.406, 0.504]],
    root: [[0.424, 0.863], [0.872, 0.9], [0.118, 0.884], [0.637, 0.998], [0.272, 0.951], [0.733, 0.8], [0.559, 0.8], [0.212, 0.816]],
    sky: [[0.07, 0.496], [0.07, 0.184], [0.222, 0.05], [0.728, 0.05], [0.829, 0.452], [0.829, 0.139], [0.93, 0.63], [0.93, 0.228]] },
];

/** Growth points: lines grown (not just "already known") plus weeds pulled. */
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
  const weeds: Spot[] = tree.weeds.slice(0, 4).map((w) => ({ today: todayTags.has(w.tag), key: `weed:${w.tag}`, kind: "weed", title: w.name, subtitle: `Weed · ${w.count} times in your games`, description: w.tip,
    action: { to: "/train", search: { weed: w.tag } }, startLabel: "Pull it", at: null }));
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
    const p = pool.shift(); if (p) l.at = [p[0]!, p[1]!];
  }
  fruit.forEach((f, i) => { const p = fruitSlots[i]; if (p) f.at = [p[0]!, p[1]!]; });
  // Root slots: the first four hold the skills (roots), the rest hold weeds as dark blight on the roots.
  roots.forEach((r, i) => { const p = tier.root[i]; if (p) r.at = [p[0]!, p[1]!]; });
  weeds.forEach((w, i) => { const p = tier.root[4 + i]; if (p) w.at = [p[0]!, p[1]!]; });

  const ordered = [...lines.filter((l) => l.rank <= 1), ...weeds, ...lines.filter((l) => l.rank === 2), ...roots, ...fruit, ...lines.filter((l) => l.rank > 2)];
  // Today's recommended steps lead the list, in the plan's order.
  const order = (sp: Spot) => sp.today ? today.findIndex((t) => (sp.key === `weed:${t.tag}`) || [...(t.lineIds ?? []), ...(t.lineId ? [t.lineId] : [])].some((id) => sp.key === `line:${id}`)) : 99;
  spots.push(...ordered.map((sp, i) => ({ sp, i })).sort((a, b) => order(a.sp) - order(b.sp) || a.i - b.i).map((x) => x.sp));
  return spots.map(({ ...s }) => { const { color: _c, rank: _r, ...rest } = s as any; return rest as Spot; });
}
