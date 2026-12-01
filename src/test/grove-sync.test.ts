import { describe, expect, it } from "vitest";
import { AUTO_SYNC_AFTER_MS, dueForSync, importMonth, readPgnGames } from "@/lib/grove-incremental-import";
import type { PlayerRecord } from "@/lib/grove-storage";

const player = (last: string | null) => ({ player_id: "p", chesscom_username: "andrew", last_import_at: last } as PlayerRecord);
const pgn = (white: string, black: string, extra = "") =>
  `[Event "Casual"]\n[Site "lichess.org"]\n[Date "2026.11.20"]\n[White "${white}"]\n[Black "${black}"]\n[Result "1-0"]\n[TimeControl "600+0"]${extra}\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 1-0\n`;

describe("auto sync timing", () => {
  it("waits 30 minutes after an import", () => {
    const now = Date.parse("2026-12-01T18:00:00Z");
    expect(dueForSync(player(new Date(now - AUTO_SYNC_AFTER_MS + 60_000).toISOString()), now)).toBe(false);
    expect(dueForSync(player(new Date(now - AUTO_SYNC_AFTER_MS).toISOString()), now)).toBe(true);
  });
  it("never runs before the first import", () => {
    expect(dueForSync(player(null))).toBe(false);
    expect(dueForSync(null)).toBe(false);
  });
  it("re-reads from the last import's month", () => {
    expect(importMonth("2026-11-28T23:00:00Z")).toBe("2026/11");
  });
});

describe("PGN import", () => {
  it("keeps games where any of your names played, either colour", () => {
    const text = [pgn("Andrew", "Bot"), pgn("someone", "andrew_lichess"), pgn("x", "y")].join("\n");
    const r = readPgnGames(text, ["andrew", "Andrew_Lichess"], "p");
    expect(r.records.map((g) => g.color)).toEqual(["w", "b"]);
    expect(r.records[1]!.result).toBe("loss");
    expect(r.notYours).toBe(1);
  });
  it("gives the same id to the same game imported twice, so it isn't duplicated", () => {
    const a = readPgnGames(pgn("Andrew", "Bot"), ["andrew"], "p").records[0]!;
    const b = readPgnGames(pgn("Andrew", "Bot"), ["andrew"], "p").records[0]!;
    expect(a.id).toBe(b.id);
  });
  it("skips variants and junk without failing the rest", () => {
    const text = [pgn("andrew", "b", '\n[Variant "Chess960"]'), "not a pgn at all", pgn("andrew", "c")].join("\n\n");
    const r = readPgnGames(text, ["andrew"], "p");
    expect(r.records).toHaveLength(1);
  });
});
