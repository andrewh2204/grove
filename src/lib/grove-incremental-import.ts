// Pulling games after onboarding: new games since the last import, a full re-sync, and PGN files.
import { parseGame, splitPgns } from "@/lib/grove";
import type { ImportResult } from "./chesscom-input";
import { importedGameRecord } from "./grove-import-adapter";
import { saveImportedGames, type GameRecord, type PlayerRecord } from "./grove-storage";

type FetchGames = (input: { data: { username: string; since?: string } }) => Promise<ImportResult>;

/** How long after an import Grove waits before checking Chess.com again on its own. */
export const AUTO_SYNC_AFTER_MS = 30 * 60 * 1000;

export function importMonth(lastImportAt: string): string {
  const date = new Date(lastImportAt);
  return `${date.getUTCFullYear()}/${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function dueForSync(player: PlayerRecord | null, now = Date.now()): boolean {
  if (!player?.chesscom_username || !player.last_import_at) return false;
  const last = Date.parse(player.last_import_at);
  return Number.isNaN(last) || now - last >= AUTO_SYNC_AFTER_MS;
}

/**
 * Fetches games from Chess.com and keeps the ones not already saved (ids come from the game itself,
 * so nothing is ever duplicated). `full` re-reads every month; otherwise only from the last import's month.
 */
export async function importNewGames(player: PlayerRecord, fetchGames: FetchGames, options: { full?: boolean } = {}): Promise<number> {
  if (!player.chesscom_username || !player.last_import_at) return 0;
  const startedAt = new Date().toISOString();
  const data = options.full ? { username: player.chesscom_username } : { username: player.chesscom_username, since: importMonth(player.last_import_at) };
  for (let attempt = 0; attempt < 4; attempt++) {
    const result = await fetchGames({ data });
    if (result.ok) {
      const records = splitPgns(result.pgn).flatMap((pgn) => {
        const record = importedGameRecord(pgn, player.chesscom_username ?? "", player.player_id);
        return record ? [record] : [];
      });
      return saveImportedGames(player, records, startedAt);
    }
    if (result.retryAfter === null) throw new Error(result.error);
    await new Promise((resolve) => setTimeout(resolve, Math.min(result.retryAfter ?? 5, 60) * 1000));
  }
  throw new Error("Chess.com is busy. New games will come in next time.");
}

export interface PgnReadResult { records: GameRecord[]; notYours: number; unreadable: number }

/**
 * Reads games from PGN text (a file or paste). A game counts as yours when one side's name matches
 * any of `names` (case doesn't matter), e.g. your Chess.com and Lichess usernames, or your name over the board.
 */
export function readPgnGames(text: string, names: string[], playerId: string): PgnReadResult {
  const wanted = names.map((n) => n.trim().toLowerCase()).filter(Boolean);
  const out: PgnReadResult = { records: [], notYours: 0, unreadable: 0 };
  for (const pgn of splitPgns(text)) {
    let mine: string | null = null;
    try {
      parseGame(pgn, ""); // throws on text that isn't a readable game
      const white = (/^\[White "([^"]*)"\]/m.exec(pgn)?.[1] ?? "").toLowerCase();
      const black = (/^\[Black "([^"]*)"\]/m.exec(pgn)?.[1] ?? "").toLowerCase();
      mine = wanted.find((n) => n === white || n === black) ?? null;
    } catch { out.unreadable++; continue; }
    if (!mine) { out.notYours++; continue; }
    try {
      const record = importedGameRecord(pgn, mine, playerId);
      if (record) out.records.push(record); else out.unreadable++;
    } catch { out.unreadable++; }
  }
  return out;
}

/** Saves games read from PGN without changing when Chess.com was last checked. */
export async function savePgnGames(player: PlayerRecord, records: GameRecord[]): Promise<number> {
  return saveImportedGames(player, records, player.last_import_at ?? new Date().toISOString());
}
