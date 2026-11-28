import { z } from "zod";
import type { ChessProfile } from "./chesscom-input";

export const MAX_ARCHIVES = 12;
export class ChessApiError extends Error {
  constructor(message: string, public retryAfter: number | null = null) { super(message); }
}
type Wait = (ms: number) => Promise<void>;
const delay: Wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function retrySeconds(header: string | null, attempt: number, now = Date.now()): number {
  if (header) {
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds >= 0) return Math.max(1, Math.ceil(seconds));
    const date = Date.parse(header);
    if (Number.isFinite(date)) return Math.max(1, Math.ceil((date - now) / 1000));
  }
  return 2 ** (attempt + 1);
}

// Consume each response before making the next call. Never parallelize Chess.com requests.
export async function chessFetch(url: string, userAgent: string, fetcher: typeof fetch = fetch, wait: Wait = delay): Promise<Response> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const response = await fetcher(url, { headers: { "User-Agent": userAgent }, redirect: "manual", signal: AbortSignal.timeout(20000) });
    if (response.status === 429) {
      const seconds = retrySeconds(response.headers.get("Retry-After"), attempt);
      await response.body?.cancel();
      if (attempt === 3 || seconds > 15) throw new ChessApiError("Chess.com needs a little breathing room. We'll try again shortly.", seconds);
      await wait(seconds * 1000);
      continue;
    }
    if (!response.ok) {
      await response.body?.cancel();
      if (response.status === 404) throw new ChessApiError("We couldn't find that username. Check the spelling and try again.");
      throw new ChessApiError("Chess.com isn't available right now. Please try again in a little while.");
    }
    return response;
  }
  throw new ChessApiError("Please try importing again shortly.");
}

const archivesSchema = z.object({ archives: z.array(z.string()).max(2400) });
export function latestArchives(archives: string[], username: string, since?: string): string[] {
  // Ignore arbitrary URLs in the provider response; rebuild only validated monthly endpoints.
  const prefix = `https://api.chess.com/pub/player/${username}/games/`;
  const months = archives.filter((url) => url.toLowerCase().startsWith(prefix))
    .map((url) => url.slice(prefix.length)).filter((month) => /^\d{4}\/(0[1-9]|1[0-2])$/.test(month))
    // Incremental imports skip months before the last import (string order matches YYYY/MM).
    .filter((month) => !since || month >= since);
  return [...new Set(months)].sort().slice(-MAX_ARCHIVES).reverse().map((month) => `${prefix}${month}/pgn`);
}

export async function fetchGamePgns(username: string, userAgent: string, fetcher: typeof fetch = fetch, wait: Wait = delay, since?: string): Promise<{ pgn: string; months: number }> {
  const response = await chessFetch(`https://api.chess.com/pub/player/${username}/games/archives`, userAgent, fetcher, wait);
  const { archives } = archivesSchema.parse(await response.json());
  const urls = latestArchives(archives, username, since);
  const texts: string[] = [];
  let length = 0;
  for (const url of urls) {
    const month = await chessFetch(url, userAgent, fetcher, wait);
    const text = await month.text();
    length += text.length;
    if (length > 32 * 1024 * 1024) throw new ChessApiError("These archives are unusually large. Your games haven't been saved; try again later.");
    texts.push(text);
  }
  return { pgn: texts.join("\n\n"), months: urls.length };
}

export async function fetchChessProfile(username: string, userAgent: string): Promise<ChessProfile> {
  const response = await chessFetch(`https://api.chess.com/pub/player/${username}`, userAgent);
  const profile = z.object({ username: z.string(), name: z.string().max(200).optional(), avatar: z.string().url().optional() }).parse(await response.json());
  let avatar: string | null = null;
  // Return the profile photo's bytes, not a third-party image link or Chess.com branding.
  if (profile.avatar) {
    try {
      const url = new URL(profile.avatar);
      if (url.protocol === "https:" && /(^|\.)chesscomfiles\.com$/.test(url.hostname)) {
        const image = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(8000) });
        const type = image.headers.get("content-type")?.split(";")[0];
        if (image.ok && type && ["image/png", "image/jpeg", "image/webp"].includes(type)) {
          const bytes = new Uint8Array(await image.arrayBuffer());
          if (bytes.length <= 512 * 1024) {
            let binary = "";
            for (const byte of bytes) binary += String.fromCharCode(byte);
            avatar = `data:${type};base64,${btoa(binary)}`;
          }
        } else { await image.body?.cancel(); }
      }
    } catch { /* A missing photo must not prevent game import. */ }
  }
  return { username: profile.username.toLowerCase(), name: profile.name ?? null, avatar };
}