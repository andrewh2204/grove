"""Native IndexedDB regression checks. Run with python3 src/test/grove-device-storage.py."""
import asyncio
from playwright.async_api import async_playwright


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context()
        page = await context.new_page()
        await page.goto("http://localhost:8080", wait_until="networkidle")
        permissions = await page.evaluate("""async () => {
          const { supabase } = await import('/src/integrations/supabase/client.ts');
          const read = await supabase.from('events').select('id');
          const update = await supabase.from('events').update({type:'visit'}).eq('id', -1);
          const remove = await supabase.from('events').delete().eq('id', -1);
          const invalid = await supabase.from('events').insert({type:'not_an_event'});
          return { readDenied: Boolean(read.error), updateDenied: Boolean(update.error), deleteDenied: Boolean(remove.error), invalidDenied: Boolean(invalid.error) };
        }""")
        assert permissions["readDenied"]
        assert permissions["updateDenied"]
        assert permissions["deleteDenied"]
        assert permissions["invalidDenied"]
        result = await page.evaluate("""async () => {
          const s = await import('/src/lib/grove-storage.ts');
          const player = { player_id: 'storage-test', chesscom_username: 'storage-check', unlock_class: null, start_snapshot: null, planted_at: '2026-01-01T00:00:00.000Z', last_import_at: null };
          await s.savePlayer(player);
          const game = { id: 'same-game', player_id: player.player_id, pgn: '[Result "1-0"]\\n\\n1. e4 e5 1-0', color: 'w', result: 'win', date: '2026-01-01', time: '', tclass: 'rapid', opening: '', white_elo: 500, black_elo: 520, analysis: null };
          const first = await s.saveImportedGames(player, [game, game], '2026-01-02T00:00:00.000Z');
          const duplicate = await s.saveImportedGames(player, [{ ...game, analysis: { changed: true } }], '2026-01-03T00:00:00.000Z');
          const saved = await s.loadGames(player.player_id);
          const after = await s.loadPlayer();
          const leaf = { player_id: player.player_id, line_id: 'line-1', progress: { runs: 1 }, custom_line: null };
          const weed = { player_id: player.player_id, game_id: game.id, ply: 2, solved: true, at: '2026-01-03T00:00:00.000Z' };
          await s.saveLeaf(leaf);
          await s.saveWeedPulled(weed);
          return { first, duplicate, count: await s.countGames(player.player_id), analysis: saved[0]?.analysis, timestamp: after?.last_import_at, leaves: await s.loadLeaves(player.player_id), weeds: await s.loadWeedsPulled(player.player_id), otherGames: await s.loadGames('different-local-player') };
        }""")
        assert result["first"] == 1
        assert result["duplicate"] == 0
        assert result["count"] == 1
        assert result["analysis"] is None
        assert result["timestamp"] == "2026-01-03T00:00:00.000Z"
        assert result["leaves"][0]["progress"] == {"runs": 1}
        assert result["weeds"][0]["solved"] is True
        assert result["otherGames"] == []
        await page.reload(wait_until="networkidle")
        await page.get_by_role("heading", name="Grow", exact=True).wait_for()
        assert await page.get_by_label("1 games imported").count() == 1
        other = await browser.new_context()
        fresh = await other.new_page()
        await fresh.goto("http://localhost:8080", wait_until="networkidle")
        await fresh.get_by_label("Your Chess.com username").wait_for()
        print("PASS: insert-only event access, duplicate IDs, no overwrites, import timestamp, leaf/weed records, reload persistence, separate device isolation.")
        await browser.close()


asyncio.run(main())