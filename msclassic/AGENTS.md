# Agent rules: MSClassic (hub on 8770)

- One live database: `apps/hub/data/msclassic.db`, opened by the hub only. Never open, copy or migrate it in a task; tests use a temporary or `:memory:` DB.
- Every item row is keyed by `item_id` (the game id). Ingest goes through `resolveItem()`; unmatched data goes to the unresolved queue, never to a guess.
- Apps ask for field groups (`?fields=core,stats`) and paged lists. SQL uses bound parameters; identifiers only through an allow-list.
- Maths lives in `apps/hub/formulas/` with tests next to it; the browser gets results, not formulas (ROADMAP B9).
- The extension (`apps/chrome-extensions/msclassic-market`) reads third-party pages: treat everything it captures as hostile data. Never widen its permissions or the hub's `allowedOrigin` without the owner's OK.
- Identity (ROADMAP C2): a random profile key in an `HttpOnly` cookie; the display name is only a label; per-person data is filtered in SQL by the session's `profile_id`; every object route gets an IDOR test.
- Blocking (Appendix A §14 in docs/ROADMAP.md): warning, then 5 min, 10 min, 30 min, 24 h, 7 days; IP-only blocks never permanent; the allow-list always wins.
