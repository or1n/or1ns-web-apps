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
- Run release.mjs from `web-apps`, with file paths relative to it (for example `shared/js/view.mjs`).
- Ratchets (`scripts/check-baseline.json`): type errors, lint warnings and raw HTML writes are all 0 and must stay 0. Fix the cause; never use @ts-ignore, eslint-disable or config changes to hide one.

## Pages
- One port per suite: MSClassic 8770, Personal 8780, Monoframe 8790. No per-app ports; every app is a path on its suite hub.
- Draw only with lit-html through `shared/js/view.mjs`. Trusted Types is enforced (policy `lit-html` only), so innerHTML and friends throw.
- Keep pages fast: big tables through `tableView` (draws in chunks), `loading="lazy"` on item images, same-origin relative API calls (gzip + ETag come from the shared server), and no `cache: "no-store"` fetches.

## Hosting (future: Synology NAS, one domain per suite)
- Never hard-code `127.0.0.1`, `localhost` or a port in code. Use relative URLs in pages, and config or env (`PUBLIC_ORIGIN`, `HOST`, `PORT`, `DATA_DIR`) in servers, the extension, BWatcher and the trays.
- Keep each suite on its own origin: MSClassic, Personal and Monoframe share no cookies or storage.
- Every new write route needs auth through the shared auth layer, never loopback alone.
- The NAS will be public through the domains. Treat `127.0.0.1` as that public server: never trust loopback, and run with `AUTH_MODE=login` when testing.
- All data and maths stay on the server. Endpoints return view DTOs with only the fields drawn, paged and capped. Put no bulk data, hidden data, `data-*` dumps or JSON blobs in the DOM, and do not import `/formulas/` in the browser.
- Details: `docs/STACK-AUDIT.md` §11.

## Items and data access (details: `docs/STACK-AUDIT.md` §13)
- Every item row is keyed by `item_id` (the game id). Every ingest goes through `resolveItem()`, and unmatched data goes to the unresolved queue, never to a guess.
- Apps ask for field groups (`?fields=core,stats`) and paged lists only. No `SELECT *`. Responses contain only the declared fields.
- Loopback is never rate-limited during development, but the rules stay in `security.json` with tests.

## Blocking (details: `docs/STACK-AUDIT.md` §14)
- Each offense shows a pop-up through the shared hub client. The ladder is: warning, 5 min, 10 min, 30 min, 24 h; then 24 h, 7 days, and finally a permanent block on IP, fingerprint, profile or account, and on the range for hosting networks only.
- The allow-list (owner, home, loopback during development) always wins. Every block keeps its evidence and can be lifted.

## Identity (details: `docs/STACK-AUDIT.md` §12)
- Each suite has one access mode:
  - Monoframe: `AUTH_MODE=none`, public.
  - MSClassic: `profile`. A random profile key in an `HttpOnly` cookie; the display name is only a label and never a key. A passkey is optional.
  - Personal: `login`. Passkey first, password with Argon2id + TOTP as the fallback, and everything behind the session.
- Per-person data is always filtered on the server by the `profile_id` or `user_id` from the session, never by an id sent in the request. Every route gets an IDOR test.
- Use only the shared auth code in `shared/node/auth/`. Never write ad-hoc login, session or token code in an app.
