# Grove database (Lovable Cloud / Supabase)

Row-level security on every table: a player can only select, insert, update and delete rows where `player_id = auth.uid()`.
`events` is insert-only for players and has no `player_id`.

| Table | Columns |
| --- | --- |
| players | `player_id uuid primary key references auth.users`, `chesscom_username text`, `unlock_class text default null` (null = automatic), `start_snapshot jsonb`, `planted_at timestamptz default now()`, `last_import_at timestamptz` |
| games | `id text` (from `parseGame`), `player_id uuid`, `pgn text`, `color text`, `result text`, `date text`, `time text`, `tclass text`, `opening text`, `white_elo int`, `black_elo int`, `analysis jsonb` (null until analysed), primary key `(player_id, id)` |
| leaves | `player_id uuid`, `line_id text`, `progress jsonb` (from `newProgress` / `recordRun`), `custom_line jsonb` (only for lines built from the player's games), primary key `(player_id, line_id)` |
| weeds_pulled | `player_id uuid`, `game_id text`, `ply int`, `solved boolean`, `at timestamptz default now()` |
| events | `id bigint generated always as identity`, `type text` (`sign_up`, `visit`, `leaf_grown`, `weed_pulled`, `import_done`), `at timestamptz default now()` |

Notes
- `branches` and `weeds` are **not stored**: `buildTree` recomputes them from `games` + `leaves` in under a second.
- Keep `pgn` as the source of truth; re-parse with `parseGame(pgn, username)` when moves are needed.
- Games are imported once and only new months are fetched later (use `last_import_at`).
