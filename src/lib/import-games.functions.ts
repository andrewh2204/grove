import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { chesscomInput, importInput, type ImportResult, type ProfileResult } from "./chesscom-input";
import { ChessApiError, fetchChessProfile, fetchGamePgns } from "./chesscom-import.server";

export const checkChessUsername = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => chesscomInput.parse(input))
  .handler(async ({ data }): Promise<ProfileResult> => {
    const contact = (process.env['GROVE_CONTACT']?.trim() || new URL(getRequest().url).origin).replace(/[\r\n]/g, "");
    const userAgent = `Grove chess trainer (open source; contact: ${contact})`;
    try { return { ok: true, profile: await fetchChessProfile(data.username, userAgent) }; }
    catch (error) {
      return { ok: false, error: error instanceof ChessApiError ? error.message : "Couldn't check that username just now. Please try again.", retryAfter: error instanceof ChessApiError ? error.retryAfter : null };
    }
  });

// Public read-only Chess.com data; no auth or player records are sent to Cloud.
export const importGames = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => importInput.parse(input))
  .handler(async ({ data }): Promise<ImportResult> => {
    const contact = (process.env['GROVE_CONTACT']?.trim() || new URL(getRequest().url).origin).replace(/[\r\n]/g, "");
    const userAgent = `Grove chess trainer (open source; contact: ${contact})`;
    try {
      const result = await fetchGamePgns(data.username, userAgent, fetch, undefined, data.since);
      await countAccount(data.username);
      return { ok: true, ...result };
    }
    catch (error) {
      return { ok: false, error: error instanceof ChessApiError ? error.message : "Your games couldn't reach Grove just now. Please try again.", retryAfter: error instanceof ChessApiError ? error.retryAfter : null };
    }
  });

/** A database client with only the public key: it can add counts, never read anything back. */
function publicDb() {
  const url = process.env['SUPABASE_URL'];
  const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
  if (!url || !key) return null;
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      headers.set("apikey", key);
      return fetch(input, { ...init, headers });
    } },
  });
}

/**
 * Counts unique Chess.com accounts without keeping usernames: the database turns the name into a
 * keyed fingerprint (see docs/unique-accounts.sql) and stores only that. Never blocks an import.
 */
async function countAccount(username: string) {
  try {
    const db = publicDb(); if (!db) return;
    await (db as unknown as { rpc: (fn: string, args: Record<string, string>) => PromiseLike<unknown> }).rpc("record_account", { username });
  } catch { /* counting is optional */ }
}

export const logGroveEvent = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ type: z.enum(["sign_up", "import_done"]) }).parse(input))
  .handler(async ({ data }) => {
    const db = publicDb();
    if (!db) return { ok: false };
    const { error } = await db.from("events").insert({ type: data.type });
    return { ok: !error };
  });