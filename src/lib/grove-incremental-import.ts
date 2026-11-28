// After restoring a tree on a new device, fetch only games from the last import month onward.
import { splitPgns } from "@/lib/grove";
import type { ImportResult } from "./chesscom-input";
import { importedGameRecord } from "./grove-import-adapter";
import { saveImportedGames, type PlayerRecord } from "./grove-storage";

type FetchGames = (input: { data: { username: string; since?: string } }) => Promise<ImportResult>;

export function importMonth(lastImportAt: string): string {
  const date = new Date(lastImportAt);
  return `${date.getUTCFullYear()}/${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export async function importNewGames(player: PlayerRecord, fetchGames: FetchGames): Promise<number> {
  if (!player.chesscom_username || !player.last_import_at) return 0;
  const startedAt = new Date().toISOString();
  const data = { username: player.chesscom_username, since: importMonth(player.last_import_at) };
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
