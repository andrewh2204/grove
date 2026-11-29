import { TAGS } from "@/lib/grove";
import type { TreeSummary } from "./grove-tree-summary";

/**
 * Grove's tree art comes in six tiers. The player moves up a tier as they earn growth points
 * (lines grown + diseases treated), never down. Each tier picture has fixed "slots" where clickable
 * things can sit; only slots that are needed light up. Coordinates are fractions of the picture.
 */
export interface Tier { n: number; name: string; at: number; src: string; w: number; h: number; ground: number; /** [x, y, angle in degrees, length as a fraction of width] for real leaves in the art */ leaf: number[][]; root: number[][]; sky: number[][] }
export const TIERS: Tier[] = [
  { n: 1, name: "Seedling", at: 0, src: "/tree-tier-1.webp", w: 1438, h: 2576, ground: 0.64,
    leaf: [[0.3873, 0.3668, -56, 0.0671], [0.5136, 0.3368, 21, 0.0709], [0.6346, 0.4121, 61, 0.0675], [0.4245, 0.3676, -20, 0.031], [0.4736, 0.3498, -45, 0.0374], [0.5216, 0.3618, 47, 0.0246], [0.4221, 0.3995, -70, 0.0282], [0.5814, 0.413, -18, 0.0264], [0.5143, 0.3932, 23, 0.0196]],
    root: [[0.4972, 0.6766], [0.5612, 0.7252], [0.3658, 0.6937], [0.6572, 0.6883], [0.5549, 0.7853], [0.2316, 0.7011], [0.3512, 0.7811], [0.7594, 0.7609]],
    sky: [[0.2051, 0.0788], [0.9145, 0.2884], [0.6919, 0.04], [0.4833, 0.1953], [0.1495, 0.2574], [0.9145, 0.1332], [0.4416, 0.04], [0.7197, 0.2108]] },
  { n: 2, name: "Sapling", at: 3, src: "/tree-tier-2.webp", w: 1438, h: 2576, ground: 0.635,
    leaf: [[0.5348, 0.2911, 27, 0.0746], [0.4924, 0.2931, -45, 0.0393], [0.4677, 0.3098, -45, 0.0792], [0.548, 0.3193, 54, 0.0602], [0.3832, 0.3337, -20, 0.0777], [0.3025, 0.3455, -62, 0.0896], [0.3289, 0.3779, -116, 0.0694], [0.427, 0.3585, 6, 0.0511], [0.4701, 0.3478, -45, 0.0374], [0.3894, 0.4002, -121, 0.0568], [0.5233, 0.3569, -113, 0.0265], [0.5643, 0.3523, 14, 0.0322], [0.5908, 0.3707, 83, 0.0343], [0.6669, 0.329, 60, 0.0626], [0.6085, 0.3232, -24, 0.0573], [0.6328, 0.3756, -30, 0.0686], [0.6996, 0.3727, 53, 0.0804], [0.5789, 0.4047, 4, 0.0523], [0.6867, 0.414, 92, 0.073], [0.6113, 0.4425, 104, 0.056]],
    root: [[0.4986, 0.6848], [0.7031, 0.6654], [0.3442, 0.6933], [0.5939, 0.7601], [0.4611, 0.7946], [0.3533, 0.7706], [0.2045, 0.731], [0.7587, 0.7686]],
    sky: [[0.2051, 0.0788], [0.9145, 0.2496], [0.08, 0.3894], [0.6641, 0.04], [0.4694, 0.1875], [0.08, 0.2263], [0.9145, 0.0943], [0.7197, 0.172]] },
  { n: 3, name: "Young tree", at: 8, src: "/tree-tier-3.webp", w: 1438, h: 2576, ground: 0.64,
    leaf: [[0.3939, 0.2727, -35, 0.0519], [0.4336, 0.2731, 32, 0.0484], [0.3912, 0.3014, -60, 0.0651], [0.4663, 0.3075, -47, 0.0812], [0.492, 0.2931, -29, 0.0364], [0.2559, 0.3094, -52, 0.0793], [0.3261, 0.3125, -20, 0.0664], [0.3738, 0.3329, -18, 0.077], [0.3042, 0.3449, -62, 0.0793], [0.42, 0.3358, -49, 0.0385], [0.4694, 0.3465, -49, 0.033], [0.1878, 0.3591, -58, 0.0787], [0.1495, 0.3688, -73, 0.048], [0.2608, 0.3668, -20, 0.0414], [0.4266, 0.3591, 17, 0.0407], [0.3303, 0.3756, -116, 0.0725], [0.1631, 0.3892, -115, 0.0731], [0.2312, 0.4002, -126, 0.0612], [0.3929, 0.3985, -123, 0.0548], [0.2855, 0.4173, -65, 0.0498], [0.2469, 0.4377, -118, 0.0675], [0.3314, 0.442, 30, 0.0589], [0.2862, 0.4526, 15, 0.0346], [0.517, 0.2527, -1, 0.0821], [0.5355, 0.2867, 37, 0.0581], [0.5859, 0.2923, 27, 0.07], [0.6537, 0.2925, 16, 0.0746], [0.7027, 0.2855, 45, 0.0443], [0.6189, 0.3175, -9, 0.045], [0.6971, 0.3086, 61, 0.0486], [0.6627, 0.3274, 58, 0.0571], [0.7319, 0.3226, 45, 0.0605], [0.7563, 0.3436, -4, 0.0557], [0.7886, 0.3362, 10, 0.048], [0.8171, 0.349, 66, 0.0654], [0.5643, 0.3507, 9, 0.0303], [0.5233, 0.3575, 55, 0.0264], [0.589, 0.3711, 66, 0.038], [0.6363, 0.376, 11, 0.073], [0.6982, 0.3738, 46, 0.0895], [0.7858, 0.3707, 73, 0.048], [0.5782, 0.4061, -2, 0.0543], [0.693, 0.4119, 127, 0.067], [0.7636, 0.3965, 61, 0.0476], [0.8505, 0.3843, 58, 0.0575], [0.8102, 0.4105, 67, 0.0801], [0.8449, 0.4274, 107, 0.0537], [0.7945, 0.4358, -5, 0.0384], [0.7406, 0.441, -33, 0.0644], [0.612, 0.4437, -66, 0.0504]],
    root: [[0.5424, 0.679], [0.4367, 0.6778], [0.354, 0.6991], [0.6439, 0.7015], [0.4186, 0.7453], [0.5981, 0.7442], [0.7038, 0.7465], [0.7643, 0.7717]],
    sky: [[0.2051, 0.0788], [0.9145, 0.203], [0.08, 0.3428], [0.6224, 0.04], [0.4416, 0.1953], [0.9145, 0.04], [0.08, 0.203], [0.678, 0.172]] },
  { n: 4, name: "Growing tree", at: 16, src: "/tree-tier-4.webp", w: 1438, h: 2576, ground: 0.635,
    leaf: [[0.4207, 0.2339, -7, 0.0568], [0.3703, 0.2459, -23, 0.0626], [0.4614, 0.243, -43, 0.0645], [0.2792, 0.2595, -45, 0.0659], [0.346, 0.2694, -50, 0.0557], [0.2295, 0.2853, -31, 0.0537], [0.2688, 0.2826, -28, 0.0551], [0.201, 0.2979, -28, 0.0479], [0.2973, 0.2863, 26, 0.0395], [0.1321, 0.3333, -58, 0.0621], [0.1652, 0.3144, -39, 0.05], [0.4339, 0.2737, 34, 0.0471], [0.6189, 0.2316, -10, 0.0402], [0.5504, 0.2244, -29, 0.0476], [0.5755, 0.2517, 41, 0.0582], [0.677, 0.2498, 20, 0.0466], [0.6519, 0.2537, 13, 0.045], [0.6207, 0.2566, 29, 0.0495], [0.6989, 0.2659, 25, 0.066], [0.751, 0.2572, 51, 0.045], [0.7389, 0.275, 28, 0.0526], [0.8182, 0.3038, 37, 0.0655], [0.7775, 0.3109, -16, 0.0493], [0.8293, 0.3251, 58, 0.0403], [0.8543, 0.3296, 59, 0.038], [0.5216, 0.2465, -7, 0.0602], [0.6502, 0.2863, 13, 0.0607], [0.1043, 0.4066, -86, 0.0446], [0.1182, 0.3756, -105, 0.0403], [0.1373, 0.4212, -116, 0.0473], [0.1297, 0.4412, -135, 0.0364], [0.1822, 0.4445, -122, 0.0656], [0.1954, 0.462, -140, 0.0415], [0.2277, 0.4752, -139, 0.0439], [0.2608, 0.4852, -124, 0.0621], [0.3032, 0.494, -172, 0.0387], [0.346, 0.4808, -168, 0.0518], [0.3314, 0.4425, 26, 0.0588], [0.2851, 0.4556, 18, 0.046], [0.3929, 0.3998, 56, 0.0552], [0.259, 0.3672, -23, 0.0439], [0.1648, 0.3901, -120, 0.0561], [0.233, 0.3998, 42, 0.0522], [0.2065, 0.4216, -57, 0.0413], [0.8992, 0.3799, 82, 0.0351], [0.8901, 0.3936, 105, 0.0331], [0.8866, 0.4163, 84, 0.0308], [0.879, 0.4371, 135, 0.0315], [0.8693, 0.46, 124, 0.037], [0.8303, 0.4589, 152, 0.0473], [0.7872, 0.4513, 126, 0.0344], [0.7319, 0.4425, 162, 0.0556], [0.7058, 0.4771, -132, 0.0433], [0.7476, 0.4854, 156, 0.0342], [0.7882, 0.473, 115, 0.0439], [0.6099, 0.4449, -68, 0.0524], [0.5772, 0.4047, 0, 0.0494], [0.8032, 0.409, 57, 0.0548], [0.8717, 0.363, 54, 0.0542], [0.6398, 0.3731, -7, 0.0547], [0.7615, 0.3965, -68, 0.0496], [0.6867, 0.3733, 55, 0.0639]],
    root: [[0.4993, 0.6817], [0.6718, 0.6654], [0.3227, 0.6774], [0.6092, 0.7946], [0.7072, 0.7422], [0.3609, 0.788], [0.8289, 0.7085], [0.1801, 0.7356]],
    sky: [[0.2051, 0.0788], [0.9145, 0.1642], [0.08, 0.304], [0.5946, 0.04], [0.4277, 0.1642], [0.831, 0.04], [0.678, 0.1642], [0.08, 0.1797]] },
  { n: 5, name: "Full crown", at: 28, src: "/tree-tier-5.webp", w: 1438, h: 2576, ground: 0.625,
    leaf: [[0.3668, 0.1964, -34, 0.0235], [0.3981, 0.198, 15, 0.0403], [0.4816, 0.1898, -22, 0.0465], [0.4392, 0.2028, -24, 0.0464], [0.3042, 0.2184, -25, 0.047], [0.2667, 0.2242, -40, 0.0464], [0.2344, 0.2312, -55, 0.0424], [0.3296, 0.2193, -23, 0.0499], [0.2041, 0.2554, -36, 0.0513], [0.1617, 0.2814, -37, 0.0402], [0.1287, 0.2931, -36, 0.0398], [0.1147, 0.3082, -23, 0.0542], [0.2364, 0.2535, -31, 0.0405], [0.3606, 0.2232, -31, 0.044], [0.6311, 0.1974, 16, 0.0383], [0.7284, 0.218, 25, 0.0408], [0.6965, 0.2139, -7, 0.0406], [0.7483, 0.2327, 39, 0.0579], [0.6502, 0.2145, 33, 0.0507], [0.791, 0.2529, 40, 0.0483], [0.8143, 0.2733, 47, 0.0492], [0.8494, 0.2904, 53, 0.0462], [0.8825, 0.3061, 103, 0.0413], [0.5146, 0.1815, 11, 0.0361], [0.5598, 0.1883, 11, 0.0355], [0.6102, 0.1955, -16, 0.0383], [0.104, 0.4057, -107, 0.0473], [0.113, 0.4342, -123, 0.0422], [0.2246, 0.474, -136, 0.0403], [0.2576, 0.4847, -122, 0.0616], [0.3025, 0.4897, -169, 0.0375], [0.347, 0.4814, -167, 0.0543], [0.3293, 0.4414, 32, 0.0571], [0.3929, 0.3998, -124, 0.0552], [0.1825, 0.4468, -126, 0.0682], [0.3255, 0.3773, -117, 0.0622], [0.1057, 0.3591, -63, 0.0622], [0.1127, 0.3775, -113, 0.0452], [0.92, 0.362, 73, 0.0363], [0.9131, 0.3853, 84, 0.0349], [0.9054, 0.4095, 63, 0.0311], [0.896, 0.4309, 121, 0.0268], [0.8887, 0.4499, 125, 0.034], [0.8675, 0.459, 135, 0.0344], [0.8258, 0.4612, 166, 0.043], [0.7058, 0.479, 153, 0.0454], [0.7424, 0.4852, 145, 0.0305], [0.7844, 0.472, 118, 0.0473], [0.5789, 0.4061, -4, 0.0544], [0.637, 0.3721, -11, 0.0446], [0.6067, 0.4425, -61, 0.0436], [0.7319, 0.4398, -35, 0.0424], [0.7876, 0.4311, -32, 0.0453], [0.8832, 0.3445, 63, 0.0389]],
    root: [[0.5522, 0.6603], [0.4131, 0.663], [0.525, 0.7155], [0.4152, 0.7298], [0.3317, 0.6949], [0.5403, 0.7721], [0.6551, 0.7085], [0.242, 0.7197]],
    sky: [[0.2051, 0.0788], [0.9145, 0.1254], [0.5668, 0.04], [0.08, 0.2651], [0.4138, 0.1254], [0.7754, 0.04], [0.08, 0.1564], [0.6641, 0.1254]] },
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
