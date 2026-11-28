import { learningPace, recordRun } from "@/lib/grove";

/**
 * Records one drill run, always passing the player's learning pace
 * (worked out from all their saved line progress) into recordRun.
 */
export function recordLineRun(progress: unknown, errors: number, allProgress: Record<string, unknown>, now = Date.now()) {
  return recordRun(progress, errors, now, learningPace(allProgress, now));
}
