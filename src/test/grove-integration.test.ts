import { describe, expect, it } from "vitest";
import { checkMove, parseGame } from "@/lib/grove";

// Smoke checks for the uploaded module and its approved chess.js dependency.
describe("Supplied Grove integration", () => {
  it("parses a player's game through chess.js", () => {
    const game = parseGame('[White "GrovePlayer"]\n[Black "Opponent"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 1-0', "GrovePlayer");
    expect(game.color).toBe("w");
    expect(game.result).toBe("win");
    expect(game.moves).toHaveLength(4);
    expect(game.moves[0]?.uci).toBe("e2e4");
  });

  it("checks an opening move without custom chess rules", () => {
    const line = { id: "integration", c: "w", moves: ["e4", "e5"] };
    expect(checkMove(line, 0, "e2", "e4").correct).toBe(true);
    expect(checkMove(line, 0, "d2", "d4").correct).toBe(false);
    expect(checkMove(line, 0, "e2", "e5").legal).toBe(false);
  });
});