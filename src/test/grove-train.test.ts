import { describe, expect, it } from "vitest";
import { trainingLists, weedPositions } from "@/lib/grove-train";

const tree: any = {
  branches: {
    w: [
      { name: "Italian", locked: false, lines: [
        { id: "a", name: "A", status: "dry", known: false },
        { id: "b", name: "B", status: "bud", known: false },
        { id: "c", name: "C", status: "closed", known: false },
        { id: "d", name: "D", status: "leaf", known: true },
      ] },
      { name: "Next", locked: true, lines: [] },
    ],
    b: [{ name: "Caro", locked: false, lines: [{ id: "e", name: "E", status: "leaf", known: false }] }],
  },
};

describe("trainingLists", () => {
  it("sorts lines into refresh, grow, grown and waiting", () => {
    const l = trainingLists(tree, { a: { due: 5 }, e: { due: 9, clean: 0 } });
    expect(l.refresh.map((x) => x.id)).toEqual(["a", "d"]); // dry first, then known lines to confirm
    expect(l.grow).toEqual([{ branch: "Italian · White", lines: [expect.objectContaining({ id: "b" })] }]);
    expect(l.grown.map((x) => x.id)).toEqual(["e"]);
    expect(l.waiting).toBe(1);
  });
});

describe("weedPositions", () => {
  const pgn = '[White "me"]\n[Black "you"]\n[Result "*"]\n\n1. e4 e5 2. Nf3 Nc6 *';
  const record: any = { id: "g1", pgn, analysis: { moves: [{ best: "e2e4" }, { best: "e7e5" }, { best: "g1f3" }, { best: "b8c6" }] } };
  it("builds positions from the game and skips pulled ones", () => {
    const out = weedPositions([{ id: "g1", ply: 2 }, { id: "g1", ply: 0 }, { id: "missing", ply: 0 }], [record], "me", [
      { player_id: "p", game_id: "g1", ply: 0, solved: true, at: "" },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ gameId: "g1", ply: 2, color: "w", played: "Nf3", best: "g1f3", opponent: "you", moveNumber: 2 });
  });
});
