// Merge rules for combining this device's records with the cloud copy.
// Each rule only ever keeps the record with more progress, so nothing is lost or downgraded.
import type { GameRecord, LeafRecord, PlayerRecord, WeedPulledRecord } from "./grove-storage";

const time = (value: string | null | undefined) => (value ? Date.parse(value) : NaN);
const earliest = (a: string | null, b: string | null) => {
  if (!a) return b;
  if (!b) return a;
  return time(b) < time(a) ? b : a;
};
const latest = (a: string | null, b: string | null) => {
  if (!a) return b;
  if (!b) return a;
  return time(b) > time(a) ? b : a;
};
function snapshotTime(snapshot: unknown): number {
  const at = (snapshot as { at?: unknown } | null)?.at;
  return typeof at === "number" ? at : Number.POSITIVE_INFINITY;
}

/** Games by id: keep the one that has analysis; otherwise keep this device's copy. */
export function mergeGame(local: GameRecord | undefined, cloud: GameRecord | undefined): GameRecord | undefined {
  if (!local) return cloud;
  if (!cloud) return local;
  if (local.analysis == null && cloud.analysis != null) return cloud;
  return local;
}

/** Leaves by line id: keep more runs, or on a tie the newer lastRun. */
export function mergeLeaf(local: LeafRecord | undefined, cloud: LeafRecord | undefined): LeafRecord | undefined {
  if (!local) return cloud;
  if (!cloud) return local;
  const runs = (leaf: LeafRecord) => Number((leaf.progress as { runs?: unknown } | null)?.runs ?? 0) || 0;
  const lastRun = (leaf: LeafRecord) => Number((leaf.progress as { lastRun?: unknown } | null)?.lastRun ?? 0) || 0;
  if (runs(cloud) > runs(local)) return cloud;
  if (runs(cloud) === runs(local) && lastRun(cloud) > lastRun(local)) return cloud;
  return local;
}

/** Player: earliest start snapshot and planted date, newest import time, never clear a value. */
export function mergePlayer(local: PlayerRecord | null, cloud: PlayerRecord | null): PlayerRecord | null {
  if (!local) return cloud;
  if (!cloud) return local;
  const startSnapshot = local.start_snapshot == null ? cloud.start_snapshot
    : cloud.start_snapshot == null ? local.start_snapshot
      : snapshotTime(cloud.start_snapshot) < snapshotTime(local.start_snapshot) ? cloud.start_snapshot : local.start_snapshot;
  return {
    player_id: local.player_id,
    chesscom_username: local.chesscom_username ?? cloud.chesscom_username,
    unlock_class: local.unlock_class ?? cloud.unlock_class,
    start_snapshot: startSnapshot,
    planted_at: earliest(local.planted_at, cloud.planted_at) ?? local.planted_at,
    last_import_at: latest(local.last_import_at, cloud.last_import_at),
  };
}

/** Two players with different Chess.com usernames must never be merged. */
export function sameTree(local: PlayerRecord | null, cloud: PlayerRecord | null): boolean {
  const a = local?.chesscom_username?.toLowerCase();
  const b = cloud?.chesscom_username?.toLowerCase();
  return !a || !b || a === b;
}

/** Weed attempts are insert-only; this key spots the same attempt on both sides. */
export function weedKey(weed: Pick<WeedPulledRecord, "game_id" | "ply" | "at">): string {
  return `${weed.game_id}|${weed.ply}|${time(weed.at)}`;
}
