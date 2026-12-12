# Security

## Reporting a problem
Please report a security problem privately through GitHub's "Report a vulnerability" (Security tab) on the repo it concerns,
not in a public issue. Say what you found, how to reproduce it, and what it affects.

## What runs today
Everything runs on one PC and listens on loopback only, one server per suite:

| Suite | Port | Access today |
|---|---|---|
| MSClassic | 8770 | this PC only |
| Personal | 8780 | this PC only |
| Monoframe | 8790 | this PC only (public site later) |

## What is in place
- **Guard first** (`shared/node/guard.mjs`, settings in `shared/security.json`): host-name check against DNS rebinding, writes
  refused from other sites, robots and `noindex` headers, scraper refusal and pace limits for anything that is not loopback.
- **Page security**: strict Content-Security-Policy with no inline scripts, `require-trusted-types-for 'script'` with one
  policy (`lit-html`), `frame-ancestors`, `nosniff`, same-origin referrer and opener.
- **Drawing**: every page draws with lit-html (`shared/js/view.mjs`); values are always text, never parsed as HTML.
  The check counts raw HTML writes, and the count is 0.
- **Database**: one SQLite file with versioned migrations and bound parameters only.
- **Secrets**: none in the code. `scripts/secret-scan.mjs` runs on every release; `.gitignore` and `scripts/sync.mjs` keep
  personal data (profiles, scans, databases, captures, cookies) out of every repo.
- **Checks on every release** (`node scripts/test-all.mjs`): tests, type check, lint, raw HTML writes and the secret scan.
  Type errors, lint warnings and raw HTML writes are all 0, and any new one fails the release.

## Known gaps (planned, see `docs/STACK-AUDIT.md`)
- No login yet: the servers rely on loopback. Sessions, CSRF, profiles and passkey login are planned (§12) and must be in place
  before anything is served beyond this PC.
- Some routes still return whole rows (`SELECT *`); view DTOs with paging and caps are planned (§10.4, §13.2).
- `style-src` still allows `'unsafe-inline'` (§10.11).
- Hosting on a NAS behind a reverse proxy with HTTPS, one domain per suite, is planned (§11).
