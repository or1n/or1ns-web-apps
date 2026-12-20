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
- **Checks on every release** (`node scripts/check.mjs`): tests, type check, lint, raw HTML writes and the secret scan.
  Type errors, lint warnings and raw HTML writes are all 0, and any new one fails the release.

## Known gaps (planned, see `docs/ROADMAP-APPENDICES.md` (Appendix A))
- No login yet: the servers rely on loopback. Sessions, CSRF, profiles and passkey login are planned (§12) and must be in place
  before anything is served beyond this PC.
- No route uses `SELECT *` (ratchet is 0); view DTOs with paging and caps are still being finished (§10.4, §13.2).
- A loopback client must send a loopback `Host` name (or one in `allowedHosts` in `shared/security.json`), which blocks DNS rebinding (421 otherwise).
- Done 2026-12-15: only the pinned extension id may call the hub; one CSP source (`shared/security.json` via `guard.mjs`); sensitive Origin-less writes (`/api/shutdown`, `/api/mwatch/open`, `/api/feedback`) need the local write token (`X-MSC-Token`, file `write-token` in the user data folder; it keeps strangers and pasted commands out, not malware running as you).
- Login: `shared/node/auth` (OIDC with PKCE, server-side sessions, CSRF, login limits) is built and tested but switched off (`auth.mode` in `shared/security.json`); until it is on, the servers rely on loopback.
- Done 2026-12-20 (roadmap B7): `style-src 'self'` only, no inline styles (use classes, `sty()` from `shared/js/view.mjs`, `adoptCss()`). Still open: `connect-src`/`img-src` allow any https host.
- Hosting on a NAS behind a reverse proxy with HTTPS, one domain per suite, is planned (§11).
