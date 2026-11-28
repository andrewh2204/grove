import { describe, expect, it } from "vitest";
import { importedGameRecord } from "@/lib/grove-import-adapter";

describe("PGN storage adapter", () => {
  it("preserves standard PGN fields and leaves analysis null", () => {
    const pgn = '[White "GrovePlayer"]\n[Black "Opponent"]\n[WhiteElo "500"]\n[BlackElo "520"]\n[Result "1-0"]\n\n1. e4 e5 1-0';
    const record = importedGameRecord(pgn, "GrovePlayer", "local-player");
    expect(record).toMatchObject({ player_id: "local-player", pgn, white_elo: 500, black_elo: 520, analysis: null, color: "w", result: "win" });
  });
  it("reports Chess960 as unsupported without changing the supplied parser", () => {
    const pgn = '[Variant "Chess960"]\n[SetUp "1"]\n[FEN "nrnkqrbb/pppppppp/8/8/8/8/PPPPPPPP/NRNKQRBB w FBfb - 0 1"]\n\n1. f4 *';
    expect(importedGameRecord(pgn, "GrovePlayer", "local-player")).toBeNull();
  });
});