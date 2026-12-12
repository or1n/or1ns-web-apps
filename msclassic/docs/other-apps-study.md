# Study: PBA-proefversie and TekenkamerPlanner

## What they are
- **PBA** (project management demo): vanilla JS. Modules register on `window.PBA`, `UI` and `Store`. It has:
  - a localStorage store built to be swapped for SharePoint, with history and audit fields
  - roles and permissions (`PBA.can`)
  - a widget dashboard with S/M/L/XL sizes and templates
  - Excel/zip/PDF export
  - a manifest with the changelog
- **TekenkamerPlanner** (drawing-office planner): a PowerShell 5.1 server on 127.0.0.1 with a session token and a Host/Origin check. It stores shared JSON/JSONL on a network share (one `publicatie.json` per task revision), plus a read copy, history, users, an agenda and an updater with releases.

## Worth adopting
| Idea | From | Where it goes in ours |
|---|---|---|
| A widget catalogue with fixed sizes (S/M/L/XL), per-user add/remove/resize, and starter templates | PBA dashboard | `bento-layout.mjs`: a size on each block, and "reset to template" |
| One `h()` DOM helper plus a shared icon set, toast, confirm, prompt and drawer | PBA `ui.js` | `shared/js`; check UI-DATABASE for gaps (drawer, prompt) |
| A store adapter with `history[]` and audit fields (who, when, before/after) on every record | PBA `store.js` | hub storage: an append-only change log per collection, so undo and "what changed" work |
| An immutable revision per change (append, never overwrite) | Tekenkamer | hub data files: JSONL plus a snapshot. Safe when several tabs write at once |
| Stale-data warning: when a read fails, keep the old list and show "may be out of date" | Tekenkamer | the shared shell's status pill |
| Tolerant reads: skip a broken record, keep the rest | Tekenkamer | hub loaders |
| A changelog in the manifest, shown as "What's new" after an update | both | shell: read `VERSION` plus `CHANGELOG`, and show it once per version |
| Written test reports (CONTROLE) | Tekenkamer | keep using node tests; that is better than prose |

## Feedback, bug and feature reporting (design)
Neither app has in-app feedback, so this would be new. It builds on our existing Report bug button.

1. **Capture.** `html2canvas` is unreliable, so use `getDisplayMedia` (needs one click to allow), with a DOM snapshot as the fallback.
2. **Annotate.** A canvas overlay with pen, arrow, box, blur (to hide names) and text.
3. **Form.** A type of bug, feature or "unexpected effect", a title and notes. The app, version, URL, browser, the last 50 console errors and recent hub log lines are attached automatically and can be seen before sending.
4. **Send.** The browser posts to the hub's `/api/feedback`. The hub stores the screenshot in the repo (e.g. a `feedback-assets` branch) or as an issue attachment, then creates the issue through the GitHub REST API with a fine-grained token kept on the hub, never in the browser. It adds labels for type, app and version, and runs a duplicate search on the title first.
5. **Offline.** If sending fails, it queues in the hub and retries later.
6. **Privacy.** Blur is on by default for character names, and a preview of exactly what will be sent is shown.

## What they do wrong
- **Tekenkamer**
  - `app.js` is 418 KB, `index.html` 107 KB and `style.css` 128 KB, each in one file. That makes it hard to review, test or cache.
  - The same files are copied into Test Omgeving, Releases and the C# proof. That will drift; use git and tags.
  - It has no git and no automated tests; checks are done by hand and written in a txt file.
  - There are 19 `innerHTML` uses. It escapes today, but one miss would allow script injection.
  - Updating is manual: quit everyone, copy folders, and run a VBS shortcut. A shared-folder JSON store has no locking, which risks lost writes, and the compact-revision change broke older clients (no version gate).
  - The data format changed several times (`Installatie` became `Updater`, users moved, `Omzetten` was dropped) without automatic migrations.
- **PBA**
  - All data is in localStorage, so there is no sharing and it is lost when the browser data is cleared.
  - Everything hangs off globals (`window.PBA`/`UI`/`Store`) rather than ES modules.
  - Permissions are checked only in the client.
  - Inline styles are scattered through the render code instead of classes.
  - PDF export goes through `window.print`.
- **Both:** Dutch-only strings are hard-coded (no i18n layer), and neither has in-app feedback or error capture.
