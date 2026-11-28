<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

# GROVE — project rules

Grove: free, mobile-first, open-source (GPLv3) chess trainer. Players enter a Chess.com username; games are imported and analyzed on-device with Stockfish; progress grows a personal tree (roots=fundamentals, trunk rings=rating per 100, left bough=White, right=Black, branches=openings, buds=unlearned lines, leaves=mastered, dry leaves=due review, weeds=recurring mistakes, golden fruit=brilliant moves). Everything earned, nothing re-locks.

- NEVER edit src/lib/grove or public/engine — pre-written, tested chess logic; import and call it, report issues instead. Why: owned and tested outside Lovable.
- Never write custom chess rules/engine/evaluation; use chess.js + grove functions.
- Stockfish runs in-browser as a Web Worker (lite single-threaded) from public/engine; never server-side analysis.
- Backend: Lovable Cloud with RLS so players only access their own rows. Anonymous sign-in first; optional email magic link later; never passwords.
- Tables (details later): players, games, branches, leaves, weeds, events. events holds anonymous counts only, never usernames.
- Server function import-games: Chess.com Published-Data API only (archives, then each month), sequential requests, header `User-Agent: Grove chess trainer (contact: anderh2204@gmail.com)`, back off and retry on 429. Public read-only data; no scraping, no Chess.com passwords.
- No Chess.com name/logo/UI/colors/pieces/sounds/move symbols; use own leaf/weed/fruit imagery.
- PWA named "Grove", installable, opening drills work offline.
- Include LICENSE (GPLv3) and a credits page for Stockfish and chess.js.
- Design (dark only): bg #0F1719, cards #1A2528, text #E6EEEA, quiet #93A39E, green #4FE08A, moss #2E8B57, gold #F2C14E, rust #E07A4F, dry leaf #C9A86A; board light #C8D5CD dark #4D6B5F, original pieces; font Lexend. Color only where alive or needing attention.
- Nav: 4 bottom tabs — Grow (tree + Today card), Train (drills, weeds, lessons later), Games (list, review, "Grow from here" vs level-matched bot), Me (rings, growth, settings, tip, feedback).
- UX: one clear next step and only one bright green button per screen; plain-word subtitles for themed terms; 44px tap targets; test at 375px; no sign-up walls/pop-ups/paywalls/ads; one win animation, respect reduce-motion; color never alone; no guilt; always a way back; friendly loading states.
- Process: build in 8 small steps, only what each message asks. Ask before schema changes, new packages, or paid services. Small commented components. After each step, tell user what to test on their phone.
- Later, not now: Lichess sign-in, tip link, custom domain.

## Integration architecture
- For the device-only phase, keep player, game, leaf, and weed records behind load/save functions in one native IndexedDB module; this avoids new dependencies and lets optional Cloud backup reuse the same record shapes later.
- Cloud saving is optional (Google or email magic link, never passwords); player tables use RLS on auth.uid(), and signed-out play stays device-only so starting Grove remains account-free.
- Device writes enqueue an IndexedDB outbox in the same transaction; a single cloud provider pulls/merges on sign-in (merge rules in grove-merge.ts, never downgrading) and pushes the outbox in batches with backoff, so offline progress is never lost.
- Public import functions validate usernames and rebuild allowlisted Chess.com monthly URLs, making every request sequential with bounded retries; this preserves the API's read-only contract without accepting arbitrary destinations.
- Read the optional GROVE_CONTACT value inside import handlers and fall back to the app request origin; this lets contact configuration change without embedding credentials or an unpublished domain.
- Keep PGN-to-storage mapping outside the protected chess module and report unsupported variants in the import summary; this preserves the supplied parser without silently treating Chess960 as standard chess.
- Run the native device-storage regression with Python Playwright against the preview server; this tests real IndexedDB without adding a browser-storage mock dependency.
- Keep the shared header and bottom navigation in the root shell, with a distinct route for each tab, so navigation and page metadata stay consistent.
- Define theme roles in the global stylesheet and use the shared Button for navigation controls, so styling and touch sizes remain consistent.
- Import the supplied chess module through `@/lib/grove`; keep its files and the browser worker unchanged so the externally maintained logic stays intact.
- Keep the supplied install icons as static public files so future app manifests and Apple home-screen links can reference stable paths.
- Keep background analysis in a browser-only singleton queue with a cross-tab Web Lock and per-game committed saves; this prevents overlapping analysis and resumes from durable records.
- Recompute the tree from stored PGNs, analyses, and leaves after committed storage notifications; persist only an atomic first snapshot so imports cannot overwrite the baseline.
