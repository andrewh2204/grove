import { describe, expect, it } from "vitest";
import { mergeGame, mergeLeaf, mergePlayer, sameTree, weedKey } from "@/lib/grove-merge";
import type { GameRecord, LeafRecord, PlayerRecord } from "@/lib/grove-storage";

const game = (analysis: unknown): GameRecord => ({ id: "g1", player_id: "p", pgn: "1. e4", color: "w", result: "win", date: "2026.11.01", time: "600", tclass: "rapid", opening: "x", white_elo: 500, black_elo: 500, analysis });
const leaf = (runs: number, lastRun: number): LeafRecord => ({ player_id: "p", line_id: "l1", progress: { runs, lastRun }, custom_line: null });
const player = (over: Partial<PlayerRecord>): PlayerRecord => ({ player_id: "local", chesscom_username: "grove", unlock_class: null, start_snapshot: null, planted_at: "2026-11-10T00:00:00Z", last_import_at: "2026-11-10T00:00:00Z", ...over });

describe("cloud merge rules", () => {
  it("games keep the copy that has analysis", () => {
    const analysed = game({ acc: 90 });
    expect(mergeGame(game(null), analysed)).toBe(analysed);
    expect(mergeGame(analysed, game(null))).toBe(analysed);
  });
  it("leaves keep more runs, then the newer lastRun", () => {
    const more = leaf(5, 1);
    expect(mergeLeaf(leaf(2, 99), more)).toBe(more);
    expect(mergeLeaf(more, leaf(2, 99))).toBe(more);
    const newer = leaf(3, 50);
    expect(mergeLeaf(leaf(3, 10), newer)).toBe(newer);
  });
  it("players keep the earliest start snapshot and planted date", () => {
    const merged = mergePlayer(
      player({ start_snapshot: { at: 200 }, planted_at: "2026-11-20T00:00:00Z" }),
      player({ player_id: "cloud", start_snapshot: { at: 100 }, planted_at: "2026-11-01T00:00:00Z", last_import_at: "2026-11-01T00:00:00Z" }),
    );
    expect(merged).toMatchObject({ player_id: "local", start_snapshot: { at: 100 }, planted_at: "2026-11-01T00:00:00Z", last_import_at: "2026-11-10T00:00:00Z" });
  });
  it("never clears a saved snapshot or username", () => {
    const merged = mergePlayer(player({ start_snapshot: { at: 5 } }), player({ chesscom_username: null, start_snapshot: null }));
    expect(merged).toMatchObject({ chesscom_username: "grove", start_snapshot: { at: 5 } });
  });
  it("refuses to merge two different Chess.com players", () => {
    expect(sameTree(player({}), player({ chesscom_username: "someone" }))).toBe(false);
    expect(sameTree(player({}), player({ chesscom_username: "GROVE" }))).toBe(true);
  });
  it("matches the same weed attempt across time formats", () => {
    expect(weedKey({ game_id: "g", ply: 3, at: "2026-11-01T10:00:00.000Z" })).toBe(weedKey({ game_id: "g", ply: 3, at: "2026-11-01T10:00:00+00:00" }));
  });
});
