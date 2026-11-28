import { z } from "zod";

export const usernameSchema = z.string().trim().min(2, "Enter your Chess.com username.").max(25, "That username is too long.").regex(/^[a-zA-Z0-9_-]+$/, "Use only letters, numbers, underscores, or hyphens.").transform((name) => name.toLowerCase());
export const chesscomInput = z.object({ username: usernameSchema });
// `since` (YYYY/MM) limits an import to that month and later.
export const importInput = z.object({ username: usernameSchema, since: z.string().regex(/^\d{4}\/(0[1-9]|1[0-2])$/).optional() });
export interface ChessProfile {
  username: string;
  name: string | null;
  avatar: string | null;
}
export type ImportResult =
  | { ok: true; pgn: string; months: number }
  | { ok: false; error: string; retryAfter: number | null };
export type ProfileResult =
  | { ok: true; profile: ChessProfile }
  | { ok: false; error: string; retryAfter: number | null };