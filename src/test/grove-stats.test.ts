import { describe, expect, it } from "vitest";
import { ending, openingFamily, pgnMoves, playerStats, winPct } from "@/lib/grove-stats";
import type { GameRecord } from "@/lib/grove-storage";

let n = 0;
function game(o: Partial<GameRecord> & { moves?: string; term?: string; opp?: string; analysis?: unknown }): GameRecord {
  n++;
  const pgn = `[White "${o.color === "w" ? "me" : o.opp ?? "them"}"]\n[Black "${o.color === "b" ? "me" : o.opp ?? "them"}"]\n[Termination "${o.term ?? "me won by resignation"}"]\n\n${o.moves ?? "1. e4 {[%clk 0:09:58]} 1... e5 2. Nf3 Nc6 1-0"}`;
  return { id: `g${n}`, player_id: "p", pgn, color: "w", result: "win", date: "2026-11-01", time: "18:00:00", tclass: "rapid",
    opening: "Italian Game Two Knights Defense", white_elo: 600, black_elo: 600, analysis: null, ...o } as GameRecord;
}

describe("stats helpers", () => {
  it("reads moves past clocks, numbers and the result", () => {
    expect(pgnMoves("[Event \"x\"]\n\n1. e4 {[%clk 0:09:58]} 1... e5 2. Nf3 {c} 2... Nc6 1-0")).toEqual(["e4", "e5", "Nf3", "Nc6"]);
  });
  it("groups openings by family", () => {
    expect(openingFamily("Italian Game Two Knights Defense Modern")).toBe("Italian Game");
    expect(openingFamily("Queens Pawn Opening Accelerated London System")).toBe("Queens Pawn Opening");
    expect(openingFamily("Sicilian Defense Bowdler Attack")).toBe("Sicilian Defense");
  });
  it("names how games end", () => {
    expect(ending('[Termination "x won by checkmate"]')).toBe("Checkmate");
    expect(ending('[Termination "x won on time"]')).toBe("Time");
    expect(ending('[Termination "Game drawn by timeout vs insufficient material"]')).toBe("Insufficient material");
    expect(ending('[Termination "Game drawn by repetition"]')).toBe("Repetition");
  });
});

describe("playerStats", () => {
  const games = [
    game({ date: "2026-10-01", white_elo: 500, black_elo: 520, result: "win", term: "me won by checkmate" }),
    game({ date: "2026-10-02", white_elo: 510, black_elo: 700, result: "win", opp: "strong" }),
    game({ date: "2026-10-03", color: "b", white_elo: 480, black_elo: 520, result: "loss", term: "them won on time", moves: "1. d4 d5 0-1" }),
    game({ date: "2026-11-20", white_elo: 560, black_elo: 560, result: "draw", term: "Game drawn by repetition",
      analysis: { acc: 80, br: [2], moves: [{ cls: "best", tags: [], phase: "opening" }, { cls: "good", tags: [], phase: "opening" }, { cls: "blunder", tags: ["hung"], phase: "middlegame" }] } }),
    game({ tclass: "blitz", white_elo: 300, black_elo: 300 }),
  ];
  const s = playerStats(games, "rapid", Date.parse("2026-11-28"));
  it("counts results and colours", () => {
    expect(s.games).toBe(4);
    expect(s.record).toEqual({ n: 4, w: 2, l: 1, d: 1 });
    expect(winPct(s.asWhite)).toBe(67);
    expect(s.asBlack.l).toBe(1);
  });
  it("tracks rating peak and 30-day change in one time class", () => {
    expect(s.rating.peak).toBe(560);
    expect(s.rating.current).toBe(560);
    expect(s.rating.change30).toBe(40);
    expect(s.rating.low).toBe(500);
  });
  it("counts brilliant moves, blunders and mistake types from analysis", () => {
    expect(s.moves.brilliant).toBe(1);
    expect(s.moves.blunders).toBe(1);
    expect(s.moves.best).toBe(1);
    expect(s.moves.mine).toBe(2);
    expect(s.tags["hung"]).toBe(1);
    expect(s.phase.middlegame).toBe(1);
    expect(s.accuracy.avg).toBe(80);
  });
  it("finds the best win, endings, streaks and openings", () => {
    expect(s.opponents.bestWin?.elo).toBe(700);
    expect(s.opponents.bestWin?.name).toBe("strong");
    expect(s.endings.won["Checkmate"]).toBe(1);
    expect(s.endings.lost["Time"]).toBe(1);
    expect(s.streak.best).toBe(2);
    expect(s.openings.w[0]).toMatchObject({ name: "Italian Game" });
    expect(s.firstMoves[0]!.name).toBe("1.e4");
    expect(s.repliesToD4[0]!.name).toBe("1…d5");
  });
  it("all time classes together", () => {
    expect(playerStats(games).games).toBe(5);
    expect(playerStats(games).rating.tclass).toBe("rapid");
  });
});
