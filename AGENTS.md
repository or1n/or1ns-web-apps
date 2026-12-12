# Agent notes (standing rules)

## Model and context
- Choose the model by blast radius, not by size alone:
  - Haiku for greps, listings and mechanical one-file edits.
  - Sonnet for normal feature work within one app.
  - Opus for auth, security, database schema or migrations, concurrency, and refactors across several files or repos. A weaker model there causes rework that costs more than it saves.
- Weighting: tokens 60 %, quality 30 %, speed 10 %. Prefer a fresh session or compaction over a long context.
- Read bounded slices: grep first, then excerpts. Start with `MAP.md`, `shared/UI-DATABASE.md` and `docs/STACK-AUDIT.md`.

## Shells and logs
- Show live progress: a visible window with %, steps and timestamps.
- Write all output to a log file in `data/logs/` before anything closes.
- Close every shell window when it is done or when it hits an error, but only after its log is written. Stop the child processes it started too, so nothing is left orphaned.
- Read only summaries and errors from logs, not the full output.

## Changes
- Commit through `node scripts/release.mjs <folder> "message" [files...]`. It runs the tests, type check, lint and secret scan, bumps the version, tags and pushes. Commit only the files you changed, and never rewrite history.
- Add no AI attribution anywhere.
- Ratchets (`scripts/check-baseline.json`) may only go down.

## Hosting (future: Synology NAS, one domain per suite)
- Never hard-code `127.0.0.1`, `localhost` or a port in code. Use relative URLs in pages, and config or env (`PUBLIC_ORIGIN`, `HOST`, `PORT`, `DATA_DIR`) in servers, the extension, BWatcher and the trays.
- Keep each suite on its own origin: MSClassic, Personal and Monoframe share no cookies or storage.
- Every new write route needs auth through the shared auth layer, never loopback alone.
- Details: `docs/STACK-AUDIT.md` §11.
