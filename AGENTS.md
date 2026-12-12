# Agent notes (standing rules)

- Use the cheapest model that can do the task: Haiku for small tasks, Sonnet for medium ones, Opus only for hard ones.
- Prefer a fresh session or compaction over a long context. Weighting: tokens 60 %, quality 30 %, speed 10 %.
- Close every shell window when it is done or when it hits an error.
- Show live progress and logs everywhere: a visible window with %, steps and timestamps, plus a log file.
- Commit through `node scripts/release.mjs <folder> "message"`. Add no AI attribution.
- Start with `MAP.md`, `shared/UI-DATABASE.md` and `docs/STACK-AUDIT.md`. Read excerpts, not whole files.
