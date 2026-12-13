> **Archived 2026-12-13: history, not current.** Audits skip this file; see `docs/archive/README.md`.

# Suite audit: web apps, trays, shared UI and storage (12 Dec 2026)

## What we are built on
- **No framework and no dependencies.**
  - Browser: plain ES modules.
  - Servers: Node 26 with the built-in `node:sqlite` (SQLite 3.54.1).
  - Trays: C#/WPF (`shared/tray`), plus one PowerShell tray (`msclassic/apps/tray/tray.ps1`).
- **Good:** nothing to install and nothing to audit for vulnerabilities, and it starts instantly.
- **Cost:** every app builds HTML from strings. That accounts for 170 `innerHTML` writes and about 350 manual `esc()` calls, and each missed `esc` is a script-injection bug. Some files are large: `content.js` is 171 KB, `scroll-lab/main.mjs` 101 KB and `sin-funding/main.mjs` 89 KB.

## What is wrong or illogical (most important first)
1. **HTML from strings everywhere.** This is the injection risk above. It also throws away input focus and scroll position on every redraw, which is why so many places need "keep focus" and "keep scroll" workarounds.
2. **Very large single files.** The extension's `content.js` and the three app `main.mjs` files mix data loading, maths and rendering. Maths that is buried in render code cannot be tested.
3. **No type checking.** One mistyped field name only shows up at runtime. JSDoc together with `// @ts-check` would catch these without a build step.
4. **Three ways to store user state:**
   - localStorage (20 files)
   - the AppData user folder through `/api/storage`
   - the hub database

   Some settings live in more than one place, and browser-only settings are lost when site data is cleared and are not shared between the hub and the trays. Rule to adopt: the hub or the user folder is the truth, and localStorage only caches it.
5. **An empty decoy database.** `hub/msclassic.db` is 0 bytes and sits next to the real `data/msclassic.db` (134 MB). Delete it so scripts cannot open the wrong one.
6. **Generated data is in git.** The hub repo tracks 1,604 files under `data/`, including scraped pages and rebuilt reference JSON, so every scan makes noisy diffs. Keep the source files and the code in git, and rebuild derived files instead of committing them.
7. **Two kinds of tray.** One is C# and one is PowerShell. They differ in behaviour and both need upkeep; move the PowerShell one onto the shared C# tray.
8. **Every server repeats the same plumbing.** Hub, potions and cash-portfolio each have their own `send`, `readBody` and routing. `shared/node/http.mjs` exists, so make all three use it, together with one route table.
9. **Settings and version have no single home.** `VERSION` files, `?v=` tags and the extension manifest are all bumped by hand. One script should do the bump and the tagging; the live-reload build token already makes `?v=` mostly unneeded.
10. **Security headers.** There is a shield, but no Content-Security-Policy on pages. A strict CSP (`script-src 'self'`) would block any injection that slips past a missing `esc`.
11. **Hand-made migrations in one place only.** The hub database has proper `user_version` migrations. The JSON files in the user folder have no version field at all.

## Libraries and frameworks worth considering
Each option below lists its pros, its cons, and how much it would help (%).
| Option | Pros | Cons | Help |
|---|---|---|---|
| **lit-html** (only the template part, 3 KB, an ES module, no build) | Safe by default (values are always escaped); updates only what changed, so focus and scroll are kept; can be adopted one view at a time; fits our string style | One small dependency to vendor into `shared/vendor` | **85 % (my pick)** |
| Preact + htm (no build) | Components and state | A bigger rewrite; a different way of thinking | 55 % |
| Svelte or React with Vite | The usual tooling, a large ecosystem | Needs a build step; rewrites everything; slower to change | 25 % |
| **`// @ts-check` with JSDoc** plus `tsc --noEmit` in the tests | Catches typos and wrong shapes; no build step | Some annotation work | **80 % (pick)** |
| A shared `node:test` runner across all repos, plus a CI action | Tests run on every push | Uses some GitHub Actions minutes | 70 % |
| Biome (lint and format, one binary) | Consistent style; finds unused code and likely bugs | One dev-only tool | 60 % |
| Keep `node:sqlite` (no ORM) | It already works, with migrations | none | keep |

## Order I would do it in
1. Quick fixes: delete the empty `.db`, add a strict CSP, add `// @ts-check` to shared files.
2. Vendor lit-html into shared and move the shared components first (item pool, dialogs, bento blocks). Then move each app one view at a time, starting with the biggest file.
3. Split `content.js` and the big `main.mjs` files into data, maths and view modules, with tests for the maths.
4. Make the hub or user folder the only place state is stored, behind one `store` module; turn localStorage into a cache.
5. Move generated data out of git, and use one version-bump script.
6. Use one tray (C#) for both suites.
