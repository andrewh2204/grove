import { describe, expect, it } from "vitest";
import { deriveTree } from "@/lib/grove-tree-summary";
import { importedGameRecord } from "@/lib/grove-import-adapter";
import { knownProgress } from "@/lib/grove";

describe("Step 4 tree derivation", () => {
  it("uses parsed ratings and stored analysis, recomputes saved line status and Today steps", async () => {
    const pgn = '[White "GrovePlayer"]\n[Black "Opponent"]\n[WhiteElo "500"]\n[BlackElo "520"]\n[UTCDate "2026.11.28"]\n[TimeControl "600"]\n[Result "1-0"]\n\n1. e4 e5 1-0';
    const record = importedGameRecord(pgn, "GrovePlayer", "p");
    if (!record) throw new Error("Missing standard game");
    record.analysis = { acc: 90, moves: [], br: [] };
    const first = await deriveTree([record], [], "GrovePlayer");
    expect(first.tree).toMatchObject({ rating: 500, tclass: "rapid", rings: 5, gamesAnalyzed: 1 });
    const line = first.tree.branches.w.flatMap((branch) => branch.lines).find((item) => item.status === "bud");
    if (!line) throw new Error("No starting line");
    const next = await deriveTree([record], [{ player_id: "p", line_id: line.id, progress: { ...knownProgress(), confirmed: true }, custom_line: null }], "GrovePlayer");
    expect(next.tree.branches.w.flatMap((branch) => branch.lines).find((item) => item.id === line.id)?.status).toBe("leaf");
    expect(next.plan).not.toEqual(first.plan);
    expect(first.startingSnapshot).toMatchObject({ rating: 500, rings: 5 });
  });
});