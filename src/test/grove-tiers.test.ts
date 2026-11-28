import { describe, expect, it } from "vitest";
import { TIERS, growthPoints, tierFor, treeSpots } from "@/lib/grove-tiers";

const tree: any = {
  branches: {
    w: [{ name: "Italian", locked: false, lines: [{ id: "a", name: "A", status: "leaf", known: false }, { id: "b", name: "B", status: "bud", known: false }, { id: "c", name: "C", status: "closed", known: false }] }],
    b: [{ name: "Caro", locked: false, lines: [{ id: "d", name: "D", status: "leaf", known: true }] }],
  },
  lines: { a: { idea: "Idea A" } },
  weeds: [{ tag: "hung", name: "Hanging pieces", tip: "Check", count: 4 }],
  roots: [{ key: "safety", label: "Piece safety", health: "needs care", perGame: 0.8 }],
  fruit: [{ gameId: "g", ply: 3 }],
};

describe("tiers", () => {
  it("counts grown lines (not just known ones) plus weeds pulled", () => {
    expect(growthPoints(tree, 2)).toBe(3);
  });
  it("moves up a tier at each threshold and never past the last", () => {
    expect(tierFor(0).tier.n).toBe(1);
    expect(tierFor(TIERS[1]!.at).tier.n).toBe(2);
    expect(tierFor(999).tier.n).toBe(6);
    expect(tierFor(999).next).toBeNull();
  });
  it("lists every clickable thing and places what fits", () => {
    const spots = treeSpots(tree, TIERS[5]!);
    expect(spots.map((s) => s.kind).sort()).toEqual(["bud", "fruit", "known", "leaf", "root", "weed"]);
    expect(spots.every((s) => s.at)).toBe(true);
    expect(spots.find((s) => s.kind === "root")!.action).toEqual({ to: "/train", search: { weed: "hung" } });
    expect(spots.some((s) => s.key === "line:c")).toBe(false); // closed lines stay quiet
  });
});
