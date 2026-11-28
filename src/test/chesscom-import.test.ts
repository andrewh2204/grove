import { describe, expect, it } from "vitest";
import { ChessApiError, chessFetch, fetchGamePgns, latestArchives } from "@/lib/chesscom-import.server";
import { usernameSchema } from "@/lib/chesscom-input";

const userAgent = "Grove chess trainer (open source; contact: https://grove.test)";
const months = Array.from({ length: 15 }, (_, index) => `https://api.chess.com/pub/player/groveplayer/games/${2025 + Math.floor(index / 12)}/${String(index % 12 + 1).padStart(2, "0")}`);

describe("Grove's public game import", () => {
  it("imports the last 12 monthly archives with only one request in flight", async () => {
    let active = 0;
    let maxActive = 0;
    const requests: string[] = [];
    const fetcher: typeof fetch = async (input, init) => {
      active++;
      maxActive = Math.max(maxActive, active);
      const url = String(input);
      requests.push(url);
      expect(new Headers(init?.headers).get("User-Agent")).toBe(userAgent);
      await new Promise((resolve) => setTimeout(resolve, 1));
      active--;
      return url.endsWith("archives") ? Response.json({ archives: months }) : new Response(`PGN ${url}`);
    };
    const result = await fetchGamePgns("groveplayer", userAgent, fetcher);
    expect(result.months).toBe(12);
    expect(requests).toHaveLength(13);
    expect(maxActive).toBe(1);
    expect(requests[1]).toBe(`${months[14]}/pgn`);
    expect(requests.at(-1)).toBe(`${months[3]}/pgn`);
    expect(result.pgn).toContain(`PGN ${months[14]}/pgn`);
  });

  it("waits before retrying a 429, honoring Retry-After", async () => {
    const order: string[] = [];
    const fetcher: typeof fetch = async () => {
      order.push("fetch");
      return order.length === 1 ? new Response("slow down", { status: 429, headers: { "Retry-After": "3" } }) : new Response("PGN");
    };
    const response = await chessFetch("https://api.chess.com/pub/player/groveplayer", userAgent, fetcher, async (ms) => { order.push(`wait:${ms}`); });
    expect(order).toEqual(["fetch", "wait:3000", "fetch"]);
    expect(await response.text()).toBe("PGN");
  });

  it("returns a long rate-limit wait to the browser instead of ignoring it", async () => {
    const fetcher: typeof fetch = async () => new Response("slow down", { status: 429, headers: { "Retry-After": "60" } });
    await expect(chessFetch("https://api.chess.com/pub/player/groveplayer", userAgent, fetcher)).rejects.toMatchObject({ retryAfter: 60 });
  });

  it("never fetches arbitrary destinations from an archive list", () => {
    expect(latestArchives(["https://evil.test/2026/01", "https://api.chess.com/pub/player/other/games/2026/01", ...months], "groveplayer")).toHaveLength(12);
    expect(latestArchives(["https://api.chess.com/pub/player/groveplayer/games/2026/13"], "groveplayer")).toEqual([]);
  });

  it("normalizes usernames and rejects URL-shaped input", () => {
    expect(usernameSchema.parse(" GrovePlayer ")).toBe("groveplayer");
    expect(usernameSchema.safeParse("../admin").success).toBe(false);
    expect(usernameSchema.safeParse("https://evil.test").success).toBe(false);
  });

  it("returns an empty PGN when a player has no archives", async () => {
    const fetcher: typeof fetch = async () => Response.json({ archives: [] });
    expect(await fetchGamePgns("groveplayer", userAgent, fetcher)).toEqual({ pgn: "", months: 0 });
  });
  it("returns a recoverable API error for a missing public player", async () => {
    const fetcher: typeof fetch = async () => new Response("Not found", { status: 404 });
    await expect(chessFetch("https://api.chess.com/pub/player/missing", userAgent, fetcher)).rejects.toBeInstanceOf(ChessApiError);
  });
});