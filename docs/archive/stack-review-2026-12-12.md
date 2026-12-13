> **Archived 2026-12-13: history, not current.** Audits skip this file; see `docs/archive/README.md`.

# Stack review (2026-12-12)

What we run, layer by layer: whether it is the fast, safe choice, and what is still open.

## What we use

| Layer | Now | Verdict |
|---|---|---|
| Runtime | Node.js 24 (built-in `fetch`, `node:test`, `node:sqlite`, native ESM) | Keep. Python or Go would add a second toolchain for no speed we can feel at this size. |
| Database | SQLite through the built-in `node:sqlite` (`msclassic/apps/hub/data/msclassic.db`) | Keep. In-process, so queries take microseconds and there is no server or password. All values are `?` parameters; table and column names come only from code. |
| Drawing | lit-html 3.3.3, vendored in `shared/vendor` and used only through `shared/js/view.mjs` | Keep. It is about 7 KB, re-renders only the changed parts, and its escaping blocks injection. |
| Components | none yet | Add full `lit` (LitElement, about 16 KB) only for shared Shadow DOM parts: `<app-modal>`, `<app-table>`, `<app-toast>`, `<app-skeleton>`. |
| Types | TypeScript 5.9 on JSDoc (`jsconfig.json`, checkJs) | Keep: you get type checks with no build step. The ratchet brings the 184 errors to 0, then we turn on `strict`. TypeScript 7 (the Go port, about 10 times faster) can drop in once it is stable. |
| Lint and format | Biome 2.6 (one Rust tool, milliseconds per file) | Keep. It runs on every edit (editor hook), in every check and before every commit. |
| Bundler | none: the browser loads ES modules over HTTP from the local server | Correct for local apps. A change shows after a reload (live reload is already in the shell). On localhost, bundling would only add a build step. |
| Code splitting | native: every module is its own file, cached by `?v=` | Use `import()` for heavy, rarely opened parts (report annotator, charts, workbook). |
| Tree shaking | not needed without a bundler, since only imported files load | If an app is ever hosted publicly, `esbuild` bundles and minifies it in under 100 ms with no config. Rollup and Vite are not needed. |
| npm | dev tools only (4 packages); the apps have **zero runtime dependencies** | Best case for safety: nothing third-party runs in the server or page except vendored lit-html, which is pinned and copied by `scripts/vendor-update.mjs`. |

## Safety, in order of each request (`shared/node/suite-server.mjs`)

1. **Guard** (works like helmet): CSP with no unsafe-inline, `nosniff`, `frame-ancestors 'none'`, `Referrer-Policy: same-origin`, robots `noindex`, scraper refusal, rate limit for anyone but this PC.
2. **Write check**: a POST, PUT or DELETE from another website is refused, which is how CSRF is blocked.
3. Body size limits (`readBody`), a path check (no `..` or NUL), and shared files served only from an allow-list.
4. Errors become a logged 500 and never leak a stack trace to the page.
5. **Secrets**:
   - they live only in environment variables or `gh auth token` on the server, and no page code holds a key;
   - `scripts/secret-scan.mjs` runs in every check, every release and every commit;
   - `.gitignore` blocks `.env*`, `*.pem`, `*.key` and similar files.
6. **Cookies**: none are used (the server only listens on this PC). If one is ever added, it must be `HttpOnly; Secure; SameSite=Strict`.

## Checks before code runs

- **On edit:** the editor hook runs Biome lint on the edited file.
- **On commit:** `.githooks/pre-commit` runs the secret scan, the tests, types and lint. Turn it on once per clone with `git config core.hooksPath .githooks`. It is on in web-apps; the personal and work repos are separate and still need it.
- **On release:** `scripts/release.mjs` runs the full check, then bumps the version, tags, commits and pushes.
- **Ratchet:** type errors, lint warnings and raw HTML writes may only go down.
- **Logs:**
  - server logs go to `data/logs/<suite>-YYYY-MM-DD.jsonl`;
  - browser errors, rejected promises, `console.error` and CSP refusals reach the same log through `shared/js/server-log.mjs`;
  - read them with `GET /api/log?level=warn`.

## Still open (in the migration plan)

1. **Check input at the door.** Each `/api` route should check its input against a small schema (type, length, allowed values) and return only chosen fields. Some routes still send `SELECT *` rows, for example `/api/items`. Plan: one tiny shared `shared/node/schema.mjs` (no dependency), applied route by route.
2. **Optimistic UI.** On a click, save and update the screen at once. If the server fails, roll back and show an error toast. This needs one shared helper (`save(optimistic, request)`) plus `<app-toast>`.
3. **Skeleton screens** instead of spinners, shared through `<app-skeleton>` and `loading.mjs`.
4. **Keyboard first** on every modal, form and table: Enter to confirm, Escape to close, Tab trapped inside a modal, `:focus-visible` rings, and an `aria-live` status line so every action says what happened. The dialog has some of this; the rest comes with the shared components.
5. **Trusted Types** (`require-trusted-types-for 'script'`) once raw HTML writes reach 0 (295 now).
6. **Stricter types:** `strict: true` and no `any` once the count reaches 0.
7. **Maths hub:** every formula in DOM-free tested modules (`formulas/`, `*-math.mjs`). It is partly done; the big app files are still being split.

## More ideas

- **Speculation Rules** (`<script type="speculationrules">` from a file) to prerender the next app in the switcher, so switching feels instant.
- **View Transitions API** for smooth screen changes without animation code.
- **`content-visibility: auto`** on long tables, so off-screen rows cost nothing.
- **SQLite tuning:** WAL is already on (`lib/db.mjs`). Adding `PRAGMA optimize` on close keeps query plans fresh.
- **HTTP caching:** `Cache-Control: immutable` for `/shared/vendor/*` and for any file with `?v=`.
- **Dependabot or `npm audit`** in the check for the 4 dev tools.
