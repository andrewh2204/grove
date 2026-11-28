import { describe, expect, it } from "vitest";
import { learningPace, newProgress, recordRun } from "@/lib/grove";
import { recordLineRun } from "@/lib/grove-drill";

describe("recordLineRun", () => {
  it("passes the player's learning pace into recordRun", () => {
    const now = 1_700_000_000_000;
    const all = {};
    const expected = recordRun(newProgress(), 0, now, learningPace(all, now));
    expect(recordLineRun(newProgress(), 0, all, now)).toEqual(expected);
  });
});
