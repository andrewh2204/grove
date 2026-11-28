import { parseGame } from "@/lib/grove";
import type { GameRecord } from "./grove-storage";

// PGN metadata identifies variants that the supplied orthodox-chess parser cannot support.
export function importedGameRecord(pgn: string, username: string, playerId: string): GameRecord | null {
  const variant = /^\[Variant "([^"]+)"\]/m.exec(pgn)?.[1];
  if (variant && !["Standard", "Chess"].includes(variant)) return null;
  try {
    const game = parseGame(pgn, username);
    return {
      id: game.id, player_id: playerId, pgn,
      color: game.color, result: game.result, date: game.date, time: game.time,
      tclass: game.tclass, opening: game.opening,
      white_elo: game.whiteElo, black_elo: game.blackElo, analysis: null,
    };
  } catch {
    throw new Error("One standard game couldn't be read by Grove's chess parser. Your games weren't saved; please try again.");
  }
}