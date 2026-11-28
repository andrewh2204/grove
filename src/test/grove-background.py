"""Real-worker regression: copy into /tmp/browser/grove-background and run there.

Uses public PGNs from Chess.com, native IndexedDB, and the unmodified Stockfish worker.
No accounts, credentials, schema changes, or mock engine are involved.
"""
import asyncio
from pathlib import Path
import requests
from playwright.async_api import async_playwright

ROOT = Path("/tmp/browser/grove-background")
ROOT.mkdir(parents=True, exist_ok=True)


def public_pgns():
    cached = ROOT / "real-games.pgn"
    if cached.exists():
        return cached.read_text()
    headers = {"User-Agent": "Grove chess trainer (open source; contact: anderh2204@gmail.com)"}
    archives = requests.get("https://api.chess.com/pub/player/erik/games/archives", headers=headers, timeout=30)
    archives.raise_for_status()
    games = requests.get(archives.json()["archives"][-1] + "/pgn", headers=headers, timeout=30)
    games.raise_for_status()
    cached.write_text(games.text)
    return games.text


async def saved(page):
    return await page.evaluate("""async () => {
      const s = await import('/src/lib/grove-storage.ts');
      const p = await s.loadPlayer();
      const games = await s.loadGames(p.player_id);
      return {done: games.filter(g => g.analysis != null).map(g => g.id),
        pending: games.filter(g => g.analysis == null).map(g => g.id), snapshot: p.start_snapshot,
        analyses: games.filter(g => g.analysis).map(g => ({id:g.id, positions:g.analysis.moves.length, acc:g.analysis.acc}))};
    }""")


async def main():
    pgn = public_pgns()
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(viewport={"width": 375, "height": 812})
        # Only observe engine messages; never replace or alter Stockfish evaluation.
        await context.add_init_script("""(() => {
          const Native = window.Worker;
          window.__goCommands = [];
          window.Worker = class extends Native {
            postMessage(message, ...args) {
              if (typeof message === 'string' && message.startsWith('go depth')) window.__goCommands.push(message);
              return super.postMessage(message, ...args);
            }
          };
        })();""")
        page = await context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        await page.goto("http://localhost:8080", wait_until="networkidle")
        await page.get_by_label("Your Chess.com username").wait_for()
        # Hold the cross-tab lock so navigation can be checked before reading begins.
        await page.evaluate("""() => {
          window.__lockReady = false;
          navigator.locks.request('grove-game-analysis', async () => {
            window.__lockReady = true;
            await new Promise(resolve => { window.__releaseReading = resolve; });
          });
        }""")
        await page.wait_for_function("window.__lockReady")
        imported = await page.evaluate("""async (pgn) => {
          const s = await import('/src/lib/grove-storage.ts');
          const g = await import('/src/lib/grove/index.js');
          const a = await import('/src/lib/grove-import-adapter.ts');
          const candidates = g.splitPgns(pgn).map(text => g.parseGame(text, 'erik'))
            .filter(game => game.color && game.moves.length >= 24 && game.moves.length <= 65)
            .sort((x,y) => (y.date+y.time).localeCompare(x.date+x.time)).slice(0,3);
          if (candidates.length !== 3) throw new Error('Need three real standard games');
          const player = {player_id:'background-real-check',chesscom_username:'erik',unlock_class:null,
            start_snapshot:null,planted_at:new Date().toISOString(),last_import_at:null};
          await s.savePlayer(player);
          const records = candidates.map(game => a.importedGameRecord(game.pgn,'erik',player.player_id));
          const count = await s.saveImportedGames(player,records,new Date().toISOString());
          window.__originalPlayer = player;
          return {count, newest:candidates[0].id, moves:candidates.map(game => game.moves.length)};
        }""", pgn)
        assert imported["count"] == 3
        print("Imported 3 real games; plies:", imported["moves"])
        await page.get_by_role("heading", name="Your growth", exact=True).wait_for()
        for tab in ["Train", "Games", "Me", "Grow"]:
            await page.get_by_role("link", name=tab, exact=True).click()
            await page.get_by_role("button", name="Reading your games: 0 of 3").wait_for()
        assert await page.evaluate("window.__goCommands.length") == 0
        await page.get_by_role("button", name="Reading your games: 0 of 3").click()
        await page.get_by_role("dialog").screenshot(path=str(ROOT / "1_details.png"))
        await page.get_by_role("button", name="Close", exact=True).click()
        baseline = (await saved(page))["snapshot"]
        assert baseline is not None
        # A second tab must wait, not launch another engine.
        other = await context.new_page()
        await other.goto("http://localhost:8080/train", wait_until="networkidle")
        await other.get_by_role("button", name="Reading your games: 0 of 3").wait_for()
        await page.get_by_role("button", name="Reading your games: 0 of 3").click()
        await page.get_by_role("dialog").wait_for()
        await page.evaluate("window.__releaseReading()")
        await page.wait_for_function("window.__goCommands.length > 0", timeout=60000)
        await page.screenshot(path=str(ROOT / "2_reading.png"), animations="disabled")
        await page.wait_for_function("""async () => {
          const s = await import('/src/lib/grove-storage.ts');
          return (await s.loadGames('background-real-check')).filter(g => g.analysis).length >= 1;
        }""", timeout=180000)
        before = await saved(page)
        assert imported["newest"] in before["done"]
        assert before["pending"], "Reload must interrupt a genuinely unfinished queue"
        assert await other.evaluate("window.__goCommands.length") == 0
        await other.close()
        await page.reload(wait_until="networkidle")
        # A real reload kills the in-flight worker and preserves only committed games.
        after = await saved(page)
        assert set(before["done"]).issubset(set(after["done"]))
        await page.wait_for_function("""async () => {
          const s = await import('/src/lib/grove-storage.ts');
          return (await s.loadGames('background-real-check')).every(g => g.analysis != null);
        }""", timeout=180000)
        await page.get_by_role("button", name="Reading your games:").wait_for(state="hidden")
        await page.get_by_text("Based on 3 analyzed games.", exact=True).wait_for()
        final = await saved(page)
        assert len(final["done"]) == 3
        assert final["snapshot"] == baseline
        assert all(item["positions"] >= 24 for item in final["analyses"])
        assert all(item["acc"] is not None for item in final["analyses"])
        await page.screenshot(path=str(ROOT / "3_completed_mobile.png"))
        # Leaf writes must recompute the text summary without changing the baseline.
        line = await page.evaluate("""async () => {
          const s = await import('/src/lib/grove-storage.ts');
          const a = await import('/src/lib/grove-tree-summary.ts');
          const g = await import('/src/lib/grove/index.js');
          const tree = (await a.deriveTree(await s.loadGames('background-real-check'), [], 'erik')).tree;
          const line = tree.branches.w.flatMap(b => b.lines).find(l => l.status === 'bud');
          if (!line) throw new Error('Missing ready line');
          await s.saveLeaf({player_id:'background-real-check',line_id:line.id,
            progress:{...g.knownProgress(),confirmed:true},custom_line:null});
          return line.name;
        }""")
        await page.get_by_text("Leaf · mastered", exact=True).first.wait_for()
        assert (await saved(page))["snapshot"] == baseline
        # A duplicate import with the old null baseline must not erase either snapshot or analysis.
        duplicate = await page.evaluate("""async () => {
          const s = await import('/src/lib/grove-storage.ts');
          const player = await s.loadPlayer();
          const games = await s.loadGames(player.player_id);
          return s.saveImportedGames({...player,start_snapshot:null},games.map(g => ({...g,analysis:null})),new Date().toISOString());
        }""")
        assert duplicate == 0
        assert (await saved(page))["snapshot"] == baseline
        assert len((await saved(page))["done"]) == 3
        assert await page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        for link in await page.get_by_role("navigation", name="Main navigation").get_by_role("link").all():
            box = await link.bounding_box()
            assert box and box["height"] >= 44 and box["width"] >= 44
        await page.set_viewport_size({"width": 1280, "height": 1800})
        await page.screenshot(path=str(ROOT / "4_completed_desktop.png"))
        assert await page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert errors == [], errors
        print("PASS: real Stockfish; newest first; cross-tab exclusion; all four tabs and detail view; reload/resume; all 3 saved; hidden pill; leaf recomputation; immutable baseline; duplicate preservation; 375px and desktop; no runtime errors.")
        await browser.close()


asyncio.run(main())