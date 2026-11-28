// Optional cloud copy of a player's Grove. Device storage stays the fast local copy;
// this module pulls/merges on sign-in and pushes queued changes in small batches.
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import {
  acknowledgeOutbox, loadOutboxRecord, loadPlayer, mergeCloudSnapshot, readOutbox, saveLeaf, savePlayer,
  type GameRecord, type LeafRecord, type OutboxEntry, type PlayerRecord, type WeedPulledRecord,
} from "./grove-storage";
import { mergeGame, mergeLeaf, mergePlayer, sameTree, weedKey } from "./grove-merge";

const PAGE = 500;
const BATCH = 25;
const json = (value: unknown) => (value ?? null) as Json;

async function fetchAll<T>(table: "games" | "leaves" | "weeds_pulled", changedAfter?: string): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    let query = supabase.from(table).select("*");
    if (changedAfter && table !== "weeds_pulled") query = query.gt("updated_at", changedAfter);
    const { data, error } = await query.order(table === "weeds_pulled" ? "at" : "updated_at").range(from, from + PAGE - 1);
    if (error) throw new Error("Couldn't reach your cloud copy.");
    rows.push(...(data as T[]));
    if (data.length < PAGE) return rows;
  }
}

export type RestoreResult =
  | { kind: "merged"; restoredNewDevice: boolean; player: PlayerRecord | null }
  | { kind: "conflict"; cloudUsername: string };

/** Pull everything from the cloud and merge it into this device. Never deletes local progress. */
export async function pullAndMerge(userId: string): Promise<RestoreResult> {
  const { data: cloudPlayerRow, error } = await supabase.from("players").select("*").eq("player_id", userId).maybeSingle();
  if (error) throw new Error("Couldn't reach your cloud copy.");
  const local = await loadPlayer();
  const playerId = local?.player_id ?? userId;
  const cloudPlayer: PlayerRecord | null = cloudPlayerRow ? {
    player_id: playerId,
    chesscom_username: cloudPlayerRow.chesscom_username,
    unlock_class: cloudPlayerRow.unlock_class,
    start_snapshot: cloudPlayerRow.start_snapshot,
    planted_at: cloudPlayerRow.planted_at,
    last_import_at: cloudPlayerRow.last_import_at,
  } : null;
  if (!sameTree(local, cloudPlayer)) return { kind: "conflict", cloudUsername: cloudPlayer?.chesscom_username ?? "" };
  // After a full first pull on this device, later opens only download rows changed since then.
  const pulledKey = `grove-cloud-pulled:${userId}:${playerId}`;
  const changedAfter = (local?.chesscom_username && localStorage.getItem(pulledKey)) || undefined;
  type Stamped = { updated_at: string };
  const [games, leaves, weeds] = cloudPlayer
    ? await Promise.all([fetchAll<GameRecord & Stamped>("games", changedAfter), fetchAll<LeafRecord & Stamped>("leaves", changedAfter), fetchAll<WeedPulledRecord & { id: string }>("weeds_pulled")])
    : [[], [], []];
  const newest = [...games, ...leaves].reduce((max, row) => (row.updated_at > max ? row.updated_at : max), changedAfter ?? "");
  await mergeCloudSnapshot(playerId, {
    complete: !changedAfter,
    player: cloudPlayer,
    games: games.map(({ updated_at: _stamp, ...game }) => ({ ...game, player_id: playerId })),
    leaves: leaves.map((leaf) => ({ player_id: playerId, line_id: leaf.line_id, progress: leaf.progress, custom_line: leaf.custom_line })),
    weeds: weeds.map((weed) => ({ player_id: playerId, game_id: weed.game_id, ply: weed.ply, solved: weed.solved, at: weed.at })),
  }, { player: mergePlayer, game: mergeGame, leaf: mergeLeaf, weedKey });
  if (newest) localStorage.setItem(pulledKey, newest);
  return { kind: "merged", restoredNewDevice: !local?.chesscom_username && Boolean(cloudPlayer?.chesscom_username), player: await loadPlayer() };
}

/** Upload queued changes in small batches. Returns how many were pushed; throws when offline/failing. */
export async function pushOutbox(userId: string): Promise<number> {
  let pushed = 0;
  for (;;) {
    const entries = await readOutbox(BATCH);
    if (!entries.length) return pushed;
    const loaded = await Promise.all(entries.map(async (entry) => ({ entry, record: await loadOutboxRecord(entry) })));
    const pick = <T>(table: OutboxEntry["table"]) => loaded.filter((item) => item.entry.table === table && item.record) as { entry: OutboxEntry; record: T }[];

    const players = pick<PlayerRecord>("players");
    for (const { record } of players) {
      const { data: remote, error } = await supabase.from("players").select("*").eq("player_id", userId).maybeSingle();
      if (error) throw error;
      const remoteRecord = remote ? { ...remote, player_id: record.player_id } as PlayerRecord : null;
      if (!sameTree(record, remoteRecord)) throw new Error("This account holds a different player's tree.");
      const merged = mergePlayer(record, remoteRecord) ?? record;
      if (JSON.stringify(merged) !== JSON.stringify(record)) await savePlayer(merged);
      const { error: upsertError } = await supabase.from("players").upsert({
        player_id: userId, chesscom_username: merged.chesscom_username, unlock_class: merged.unlock_class,
        start_snapshot: json(merged.start_snapshot), planted_at: merged.planted_at, last_import_at: merged.last_import_at
      });
      if (upsertError) throw upsertError;
    }

    const games = pick<GameRecord>("games").map(({ record }) => ({
      player_id: userId, id: record.id, pgn: record.pgn, color: record.color, result: record.result, date: record.date,
      time: record.time, tclass: record.tclass, opening: record.opening, white_elo: record.white_elo, black_elo: record.black_elo,
      analysis: json(record.analysis),
    }));
    // Analysed games overwrite; unanalysed ones only fill gaps so they never replace a cloud analysis.
    const analysed = games.filter((game) => game.analysis !== null);
    const plain = games.filter((game) => game.analysis === null);
    if (analysed.length) { const { error } = await supabase.from("games").upsert(analysed); if (error) throw error; }
    if (plain.length) { const { error } = await supabase.from("games").upsert(plain, { ignoreDuplicates: true }); if (error) throw error; }

    const leaves = pick<LeafRecord>("leaves");
    if (leaves.length) {
      const { data: remote, error } = await supabase.from("leaves").select("line_id, progress, custom_line").in("line_id", leaves.map(({ record }) => record.line_id));
      if (error) throw error;
      const remoteByLine = new Map(remote.map((row) => [row.line_id, row]));
      const rows = [];
      for (const { record } of leaves) {
        const row = remoteByLine.get(record.line_id);
        const cloud = row ? { player_id: record.player_id, line_id: row.line_id, progress: row.progress, custom_line: row.custom_line } : undefined;
        const winner = mergeLeaf(record, cloud) ?? record;
        if (winner !== record) await saveLeaf(winner); // the cloud was ahead: bring this device up to date
        rows.push({ player_id: userId, line_id: winner.line_id, progress: json(winner.progress), custom_line: json(winner.custom_line) });
      }
      const { error: upsertError } = await supabase.from("leaves").upsert(rows);
      if (upsertError) throw upsertError;
    }

    const weeds = pick<WeedPulledRecord>("weeds_pulled").map(({ record }) => ({ player_id: userId, game_id: record.game_id, ply: record.ply, solved: record.solved, at: record.at }));
    if (weeds.length) {
      const { error } = await supabase.from("weeds_pulled").upsert(weeds, { onConflict: "player_id,game_id,ply,at", ignoreDuplicates: true });
      if (error) throw error;
    }

    await acknowledgeOutbox(entries);
    pushed += entries.length;
  }
}
