# Grove chess logic (`src/lib/grove`)

Tested chess logic for Grove. **Do not edit these files.** Import from `@/lib/grove` (or `src/lib/grove/index.js`).
Requires the npm package `chess.js@1.4.0` and the Stockfish files in `public/engine/`.

Licence: GPLv3 (Grove includes Stockfish). Credits: Stockfish, stockfish.js by nmrugg, chess.js by jhlywa.

## The flow
1. **Import:** the `import-games` server function returns PGN text. Split it with `splitPgns(text)`, then `parseGame(pgn, username)` for each game. Save to the `games` table (see SCHEMA.md).
2. **Analyse** (in the browser, newest game first, one at a time):
   ```js
   const engine = getEngine();          // Stockfish worker from /engine/stockfish-19-lite-single.js
   await engine.ready;
   const analysis = await analyzeGame(game, (fen) => engine.evaluate(fen), (fraction) => setProgress(fraction));
   ```
   Store `analysis` on the game row. Never analyse two games at the same time.
3. **Build the tree** whenever games or progress change:
   ```js
   const tree = buildTree({ games, progress }); // progress = { [lineId]: leaves.progress }
   const plan = todayPlan(tree);                // the "Today" card steps
   const layout = treeLayout(tree, { width, height, seed: username }); // positions for the SVG
   ```
4. **Save a starting snapshot once** at sign-up: `snapshot(tree)` -> `players.start_snapshot`. Later, `growthSince(tree, snap)` for the Me tab.

## Main functions
| Function | What it does |
| --- | --- |
| `splitPgns(text)` | One PGN string per game |
| `parseGame(pgn, username)` | `{ id, color ('w'/'b'/null), result ('win'/'loss'/'draw'), white, black, whiteElo, blackElo, date, time, tc, tclass, opening, moves: [{ san, uci, from, to, before, after, clk }] }`. Store `pgn` and re-parse when needed; `moves` can be rebuilt. |
| `analyzeGame(game, evalFn, onProgress)` | `{ acc, firstBig, start, br, moves: [{ drop, cls ('best'/'good'/'inaccuracy'/'mistake'/'blunder'), tags, phase, best, w, mate, bril }] }`. `br` = plies of brilliant moves. |
| `TAGS` | Mistake types: `hung`, `missedWin`, `pawn`, `allowedMate`, `missedMate`, `plan`, `lowTime`, each with `name`, `short`, `tip` |
| `buildTree({ games, progress, unlockClass? })` | The whole personal tree (shape below) |
| `todayPlan(tree)` | Up to 3 steps: `refresh` (lineIds), `weed` (tag, positions), `grow` (lineId, branchId). Each has `title` and `subtitle`. |
| `treeLayout(tree, { width, height, seed })` | SVG geometry: trunk, rings, roots, boughs, branches (`d` paths), leaves (x, y, status), weeds, fruit |
| `snapshot(tree)`, `growthSince(tree, snap)` | Growth since the player joined |
| `ALL_LINES`, `LEVELS` | Opening library. A line: `{ id, c, name, moves, notes, idea, level }` |
| `isMyTurn(line, ply)`, `fenAt(line, ply)` | Drill helpers |
| `checkMove(line, ply, from, to)` | `{ legal, correct, san, expected }` |
| `hintFor(line, ply, wrongCount)` | `{ level 1–3, text, highlight: [squares] }` |
| `recordRun(progress, errors)` | Updates mastery and review dates: `{ progress, justMastered, message }` |
| `newProgress()` | Empty progress for a line |
| `judgeMove(fen, uci, evalFn)` | Grades one move in "Grow from here": `{ san, cls, drop, tags, betterSan, best, wAfter }` |
| `explainMove(fen, uci, pv?)` | Plain-English reason for a move |
| `coachTips(fen, myColor, pv)` | Short advice for a position |
| `botMove(fen, elo, engine)`, `nearestBotLevel(rating)`, `BOT_LEVELS` | Level-matched bot for "Grow from here" |
| `customLine(opening)`, `checkLine(line, engine)` | Lines built from the player's own openings, checked by Stockfish |
| `winPct(cpWhite)` | Evaluation -> White's winning chance (0–100) for an eval bar |

## Tree shape (`buildTree` result)
```js
{
  tclass: 'rapid', rating: 352, rings: 3,
  unlockedLevels: [0], nextUnlock: { at: 400, pointsAway: 48 },
  branches: {
    w: [{ id, name, color, source: 'yours' | 'library', games, share, record, level, range, locked, opensAt,
          lines: [{ id, name, status: 'leaf' | 'dry' | 'bud' | 'closed', known }] }],
    b: [ ... ]
  },
  lines: { [lineId]: line },             // full line objects, including the player's custom lines
  roots: [{ key, label, health: 'healthy' | 'needs care' | 'unknown', perGame }],
  weeds: [{ tag, name, tip, count, perGame, examples: [{ id: gameId, ply, drop, date }] }],
  fruit: [{ gameId, ply, date }],
  gamesAnalyzed: 12
}
```
- `bud` = ready to learn; `closed` = waits for the line before it on the branch; `dry` = review due; `known: true` = already played correctly in the player's games, confirmed by one clean run.
- A locked branch (`locked: true`) is the next level, drawn faint with "Opens at {opensAt}".
- Nothing ever re-locks: `unlockRating` uses the best rating of the last 30 days.

## Difficulty and pacing (keep it challenging, never over their head)
Two different numbers, on purpose:
- `tree.rating` (unlocks) = the best **10-game median** rating the player has ever held in their main time control. A slump never re-locks anything, and one lucky game doesn't unlock content early.
- `tree.level` (difficulty) = the **median of the last 20 games**. Use it for the bot and for what to suggest. `tree.latest` is the newest rating, `tree.accuracy` the average Grove accuracy of the last 20 analysed games (show both on the Me tab as "Grove level").

`tree.pace` is 'fast' | 'steady' | 'gentle', from the player's last 30 drill runs (aim: about 70–85% clean):
- Pass it to `recordRun(progress, errors, Date.now(), tree.pace)`: 'fast' masters a line in 2 clean runs instead of 3.
- `hintAfter(tree.pace)` = wrong tries before the idea hint shows (1 when 'gentle', else 2).
- `lineChunks(line, tree.pace)` = for 'gentle', learn long lines in growing chunks of 6 plies (replay earlier moves automatically).
- When 'fast', offer one stretch line from the next level as a "challenge bud" (clearly labelled, optional).
- Bot: `nearestBotLevel(adaptBotLevel(tree.level, lastThreeResultsVsBot))`, so it moves up 100 after 3 straight wins and down 100 after 3 straight losses.

## Weed positions (pulling a weed)
An example `{ id, ply }` points to a game and the ply of the player's mistake. Show the position **before** the mistake
(`game.moves[ply].before`) and ask for a better move. The engine's answer is `game.analysis.moves[ply].best` (UCI).
Accept the engine's move or any move whose `judgeMove` class is `best` or `good`.

## Rules for the UI
- Run Stockfish only through `getEngine()`; one engine per page.
- Keep the screen responsive: `analyzeGame` is slow (about 1 second per game on a laptop, more on phones).
- Colours: leaf/bud green #4FE08A, dry leaf #C9A86A, weed rust #E07A4F, fruit gold #F2C14E, locked = 30% opacity outline.
