import { describe, expect, it, vi } from "vitest";
import { createAnalysisQueue, type AnalysisProgress } from "@/lib/grove-analysis-queue";
import type { GameRecord } from "@/lib/grove-storage";

function record(id: string, date: string, analysis: unknown = null): GameRecord {
  return { id, date, analysis, player_id: "p", pgn: id, color: "w", result: "draw", time: "12:00:00", tclass: "rapid", opening: "", white_elo: 500, black_elo: 500 };
}
function fixture(records: GameRecord[]) {
  const states: AnalysisProgress[] = [];
  const order: string[] = [];
  let active = 0;
  let peak = 0;
  const deps = {
    load: async () => records,
    parse: (pgn: string, username: string) => { expect(username).toBe("GrovePlayer"); return { id: pgn, white: username, black: "Opponent", date: "2026-11-28" }; },
    analyze: vi.fn(async (game: { id: string }, progress: (fraction: number) => void) => {
      active++; peak = Math.max(peak, active); order.push(`analyze:${game.id}`);
      await Promise.resolve(); progress(1); active--; return { v: 1 };
    }),
    save: vi.fn(async (_player: string, id: string, analysis: unknown) => {
      await Promise.resolve(); order.push(`save:${id}`);
      const game = records.find((item) => item.id === id);
      if (game) game.analysis = analysis;
    }),
    publish: (state: AnalysisProgress) => states.push(state),
    yieldUI: vi.fn(async () => {}),
    exclusive: vi.fn(async (work: () => Promise<void>) => { await work(); }),
  };
  return { deps, states, order, peak: () => peak };
}

describe("Step 4 background queue", () => {
  it("analyzes newest first, ONE game at a time, saving before the next game", async () => {
    const f = fixture([record("old", "2026-10-01"), record("new", "2026-11-28"), record("middle", "2026-11-01")]);
    const queue = createAnalysisQueue(f.deps);
    await queue.run("p", "GrovePlayer");
    expect(f.order).toEqual(["analyze:new", "save:new", "analyze:middle", "save:middle", "analyze:old", "save:old"]);
    expect(f.peak()).toBe(1);
    expect(f.deps.yieldUI).toHaveBeenCalledTimes(3);
  });
  it("never starts a second queue when multiple app updates request analysis", async () => {
    const f = fixture([record("new", "2026-11-28")]);
    const queue = createAnalysisQueue(f.deps);
    const first = queue.run("p", "GrovePlayer");
    const second = queue.run("p", "GrovePlayer");
    expect(second).toBe(first);
    await Promise.all([first, second]);
    expect(f.deps.exclusive).toHaveBeenCalledTimes(1);
    expect(f.deps.analyze).toHaveBeenCalledTimes(1);
  });
  it("resumes from saved analyses after app open and hides progress when done", async () => {
    const f = fixture([record("done", "2026-11-28", { v: 1 }), record("pending", "2026-11-01")]);
    await createAnalysisQueue(f.deps).run("p", "GrovePlayer");
    expect(f.order).toEqual(["analyze:pending", "save:pending"]);
    expect(f.states.find((state) => state.status === "reading")).toMatchObject({ completed: 1, total: 2 });
    expect(f.states.at(-1)).toMatchObject({ status: "idle", completed: 2, total: 2 });
    await createAnalysisQueue(f.deps).run("p", "GrovePlayer");
    expect(f.deps.analyze).toHaveBeenCalledTimes(1);
  });
  it("does not advance if saving fails and retries the unsaved game", async () => {
    const f = fixture([record("new", "2026-11-28"), record("old", "2026-10-01")]);
    f.deps.save.mockRejectedValueOnce(new Error("Storage full"));
    const queue = createAnalysisQueue(f.deps);
    await queue.run("p", "GrovePlayer");
    expect(f.order).toEqual(["analyze:new"]);
    expect(f.states.at(-1)).toMatchObject({ status: "error", error: "Storage full" });
    await queue.run("p", "GrovePlayer");
    expect(f.order).toEqual(["analyze:new", "analyze:new", "save:new", "analyze:old", "save:old"]);
  });
  it("picks up newly imported games before older pending games", async () => {
    const records = [record("current", "2026-11-01"), record("old", "2026-10-01")];
    const f = fixture(records);
    const save = f.deps.save.getMockImplementation();
    f.deps.save.mockImplementation(async (player, id, analysis) => {
      if (save) await save(player, id, analysis);
      if (id === "current") records.push(record("imported", "2026-11-28"));
    });
    await createAnalysisQueue(f.deps).run("p", "GrovePlayer");
    expect(f.order.filter((entry) => entry.startsWith("analyze:"))).toEqual(["analyze:current", "analyze:imported", "analyze:old"]);
  });
});