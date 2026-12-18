# UI unification plan: one MapleStory-looking UI for every MSClassic surface

Status: audit only (nothing was changed). Date: 2026-12-18.
Surfaces: hub web, Market, Scroll Lab, Sin Builder, NX Portfolio, Potion Market, Wiki, Chrome extension panel/dock, BWatcher (+ overlays), tray.
Rules that bind this plan: all pictures come only from the hub's own extract (`msclassic/apps/hub/data/sprites`, `data/icons/game`); whole-number nearest-neighbour scaling only, never anti-aliased; build at 1x then scale; draw with lit-html only (Trusted Types); no new hard-coded ports; Nexon credit stays in the private data repo.

## 1. Inventory per surface (what each uses now, and where they differ)

### 1.1 Shared web design (the base everything should inherit)
- Tokens: `shared/design/tokens.css` (3.8 KB). Fonts `--font-ui` Segoe UI Variable stack, `--font-mono` Cascadia (tokens.css:10-11); 4 px space grid (:21-26); `--radius: 0`, `--border-w: 1px` (:29-30); motion `--dur-press/hover/enter`, `--ease` (:49-56); `--state-hover/press`, `--focus-w: 2px` (:58-60). Dark/light colours as `:root[data-theme=...]` blocks (:63-117). No `@layer`, no `light-dark()`, no oklch.
- Theme: `shared/design/themes/maplestory.css` recolours tokens (orange head `--ms-head-1/2`, `--ms-frame`, `--ms-gold`, :20-52), cream light theme (`--bg #f3e7cf`, `--accent #e0761f`), `.ms-window` = 2 px CSS border + CSS gradient title bar (:63-66). This is a CSS imitation, not game sprites.
- Maple parts: `shared/design/maple-ui.css` (14.8 KB): equipment window `.eqw`, stat window `.statw`, item icon `.item-icon` with `image-rendering: pixelated` (:15). Tabs `.eqw__tab` are flat CSS boxes (:25-26), not the game tab art.
- Components: `components.css` (72.7 KB, 1 `prefers-reduced-motion` guard count 2); buttons `.btn/.icon-btn` flat 1 px border, `cursor: pointer` (components.css:46-60); pixel icons `image-rendering: pixelated` at :409, 574, 617, 657, 743, 759, 770, 777.
- Cursor: `shared/js/cursor.mjs` draws a sprite cursor in-page (animated); sheet at `shared/design/cursors/maplestory/sheet.png` + `frames/` + `sheet.json` (256x132 atlas, hotspots in `frames/cursors.json`). Opt-in per app.
- Loader: `shell.css:298-306` `.page-loader` hand-drawn pixel bar with hard-coded colours (`#1b1b2b`, `#ffb53a`, `#ff8a00`, `#d33`), not the game gauge sprite.
- Scrollbars: no custom scrollbar anywhere in shared CSS (only `scrollbar-gutter`, forms.css:88, layout.css:3, shell.css:236). Dialogs: no shared sprite dialog.

### 1.2 Web apps (each only adds its own layout)
- hub web `msclassic/apps/hub/web/css/` (hub, data, nexon, vitals, vitals-hud): vitals HUD hard-codes `font-family: Tahoma,"Segoe UI",Verdana` and colours `#f4ecd2` (vitals-hud.css:2); the rest inherit shared tokens.
- Market `css/compass.css` (1.6 KB), NX Portfolio `css/app.css` (11 KB, only `--frame-max` and `--view-display` overrides at :4, :9), Scroll Lab `css/lab.css` (12 KB), Sin Builder `css/builder.css` (19 KB) and `planner.css`: all inherit tokens; Sin Builder and Scroll Lab hold the most local look code.
- Potion Market `css/styles.css:4` has its own `:root { ... }` block (own tokens: a divergence to remove).
- Wiki: shares the shell; same tokens (not separately audited at file level beyond shell.css).
- Common problem: every app is "flat dark panel + orange accent". No app uses a game button, game tab, game scrollbar or game window frame sprite. `.item-icon`, `.pp-icon` (`maple-ui.css:15, 87`) are the only sprite elements, and `--icon-box: 40px` is used for raw 1x icons.

### 1.3 Chrome extension (own CSS copy, diverges from shared)
- `chrome-extensions/msclassic-market/panel.js`: whole stylesheet is one inline template string `STYLE` injected as `<style>` into a shadow root (`panel.js:154-155`, `attachShadow({mode:"open"})`). Not a constructed stylesheet; not generated from shared tokens.
- Own palette, differs from `tokens.css`: `--bg #151718, --panel #202325, --line #3a4048, --accent #f0952e` (panel.js:25) vs shared `--bg #1b1d21, --accent #c8b476` (tokens.css dark) and `#e0761f/#f0952e` in maplestory.css. Light mode uses the cream palette (panel.js:29-30) with different `--line`/`--muted` values than maplestory.css.
- Differences: scale unit `--u: calc(1px * var(--scale,1))` on every size (:25); pill shapes `border-radius: 99px/999px` on chips and `.seg2` (:53, :95) and rounded 6-8 px on `.trash`, `.slotsrow` (:54-55) although the shared contract is radius 0; badge `border-radius: calc(9*var(--u))` (:40); round scrollbar thumb `border-radius: calc(6*var(--u))` (:22); native `select` chevron drawn with gradients (:72); buttons `1px solid var(--line)` (:77); font `"Segoe UI Variable"` stack (:47), no game font; no sprites at all (no `web_accessible_resources` for images: manifest only exposes `inject.js`, manifest.json:167-176).
- `banner.js` (45 lines) has its own small inline styling.
- Constraints: CSP `script-src 'self'` for extension pages (manifest.json:180); the panel is injected by content script into third-party pages, so sprite URLs must come from `chrome.runtime.getURL` (needs `web_accessible_resources` for the asset folder, which widens `matches`: owner approval per `msclassic/AGENTS.md`) or be inlined as data URIs in the generated stylesheet.

### 1.4 BWatcher (WinUI 3, .NET 10) and its overlays
- Main window: stock Fluent/WinUI 3: `XamlControlsResources`, Mica backdrop (`MainWindow.xaml:11`), cards `CardBackgroundFillColorDefaultBrush` with `CornerRadius OverlayCornerRadius` (`App.xaml:11-16`), three hard-coded status brushes `#3FB97A, #E5484D, #8A8F98` (App.xaml:19-21), `Viewbox` scaling (MainWindow.xaml:36). Theme toggle follows Windows, not the web theme. Looks nothing like the MapleStory web apps.
- Overlays are GDI+ (`System.Drawing`): `VitalsOverlay.cs` hard-codes cream `216,200,143`, gold `255,216,74`, ink `10,13,23`, HP/MP/XP 4-band colour arrays (:256-259), frame colours `58,74,107`, `106,90,52`, `143,126,82` (:271-292), font `Tahoma` bold in pixels (:304, :328; AlertRender.cs:137) and user-chosen font in `AlertRender.cs:62-63` (falls back to Segoe UI). `fonts[]` built from `vitals-fonts.json` bitmap digits (`VitalsOverlay.cs:128`): this is the one place already using game glyphs.
- `Services/MapleCursor.cs` already renders the game cursor. `Assets/` holds only `bwatcher.ico` and `haste.png`.
- Stack consequence: tokens must arrive as a generated C# class or XAML `ResourceDictionary` (WinUI) and a JSON the overlay code reads; there is no CSS.

### 1.5 Tray
- `shared/tray` is WinUI 3 (`App.xaml`, `NativeMenu.cs`, `TrayHost.cs`); native context menu, icon `maplestory.ico`. Menus are OS-drawn: only icons and strings are brandable. Low priority; give it the same icon set and accent only.

### 1.6 Summary of divergences
| Concern | Web shared | Extension | BWatcher/overlay | Tray |
|---|---|---|---|---|
| Palette | tokens.css + maplestory.css | own copy panel.js:25-30 | hard-coded RGB in C# | OS |
| Radius | 0 | 6-999 px in places | WinUI rounded cards | OS |
| Font | Segoe UI Variable | Segoe UI Variable | Segoe UI / Tahoma / bitmap digits | OS |
| Buttons | flat CSS | flat CSS | WinUI Fluent | OS |
| Scrollbar | native | rounded thumb | WinUI | n/a |
| Cursor | sprite (opt-in) | none | `MapleCursor.cs` | none |
| Loader | CSS pixel bar | none | none | none |
| Dark/light | `data-theme` attr | media query + class | follows Windows | OS |

## 2. Game art available, missing, and fonts

All paths relative to `msclassic/apps/hub/data/sprites/ui/` (the hub's own client extract; PNGs are native 1x). Counts: 20,884 UI PNGs in about 78 folders. Sizes read from PNG headers.

### 2.1 Usable now (all 1x)
- Buttons with 4 states (normal/mouseOver/pressed/disabled, some keyFocused): `Basic/BtOK2` 47x18 (+keyFocused 41x20), `Basic/BtCancel2|3`, `BtYes2`, `BtNo2`, `BtClose` 12x12, `BtMin/BtMax/BtHide`, `BtPlus/BtMinus`, `BtUP/BtDown`, `Basic/BtComboBox`; `CommonButton/{get,reset,search,send,start,use}` e.g. get 66x16, search 40x16, use 37x16, reset 64x25; `PopupWindow/{BtOK,BtCancel,BtYes,BtNo,BtSubmit,...}`; `ContextMenu/Bt*` 85x14.
- Tabs: `Basic/Tab2`, `Tab3`, `Tab5` as left/middle/right/fill parts (e.g. Tab2: left 4x19, middle 8x19, right 4x19, fill 1x19, states 0/1/2); `Equipment/tab_mainTab`.
- Scrollbars: `Basic/VScr3` (13x12 parts: base, prev0-2, next0-2, thumb0-2, disabled), `VScr4`/`VScr5` 15x13 variants, horizontal `HScr3/4/5`; `Slider/Base` (left 3x8, mid 1x8, right 3x8), `Slider/0` thumb 22x14, `Slider/1` thumb 10x10.
- Window pieces: `UIToolTip/Item/Frame2` is a real 9-slice (nw/ne 13x13, n/s 1x13, e/w 13x1, c 1x1): ideal for `border-image`; `UIToolTip/Item/Frame` (238 wide top 11 / line 1 / bottom 8); `Basic/DragBar` normal/pressed (left 8x30, mid 1x30, right 8x30) = title bar; `Basic/Notice3` (266 wide: top 21, mid 20, bottom 55); `Equipment/backgrnd.png` 174x308 (whole window), `StatusBar/backgrnd.png`.
- Controls: `Basic/CheckBox` (4 states 12x12), `Basic/ComboBox` (left 5x17, mid 5x17, right 18x17, 4 states), `Slider`.
- Digits: `Basic/ItemNo` 0-9 (8x11, "1" is 5x11), `Basic/LevelNo` 0-9 + blank (11x13), tooltip digits `Tooltip/Equip/Can/0-9` (5x7); HUD bitmap fonts in `sprites/hud/fonts/` (e.g. `level-no.png` 132x13, `cooldown-large.png` 106x13, `cooldown-medium.png` 97x12, `cooldown-small.png` 87x11, `item-count.png` 87x11, `event-timer.png` 90x12, `mainbar-gauge.png`, `statusbar-gauge*.png`); glyph tables in `data/game/vitals-fonts.json` (bit rows, ox/oy, atlasX) and `data/game/hud.json`; gauges in `data/game/gauge-sprites.json` (HP/MP frame 107x16, fill 105x14, EXP frame 117x16, 4 px slice left/right).
- Cursor: `Cursor/0..N` 73 frames (e.g. 24x28, 29x30, animated sets 2 = 7 frames); shared atlas at `shared/design/cursors/maplestory/sheet.png` (256x132) with `sheet.json` and hotspots.
- Icons: items `data/icons/game/<itemId>.png` (about 71k files incl. sprites), skills `data/icons/skills/<id>.png` (3rd/4th job parked in `_parked/`), key caps `sprites/keycaps/`, `StatusBar/button_*` (Equip, Inven, Skill, Stat, Key, Menu...), `QuestIcon`, `BuffIcon`, `ItemIcon` (protector/shadow/timeLimit). Tooltip category art `Tooltip/Equip/{Property,Star,WeaponCategory,ItemCategory}`.

### 2.2 Gaps (not found as one generic piece; owner must capture from the open game)
Nothing needs to be invented. Captures are only to verify how the client composes pieces, and for pieces that are drawn by code, not stored as PNG:
1. A plain generic window (Equip window `I`) at 100% window size: title bar, body border, how the corners/edges meet (the extract has `backgrnd.png` whole windows but not a reusable window frame).
2. A dialog with OK/Cancel (e.g. a confirm popup) and a notice (`Notice3`) to confirm text colours and padding.
3. The Skill window (`K`) with its tabs and a scrollbar mid-drag (thumb states).
4. The Inventory (`I`) tab row, checkbox and combobox open state.
5. Tooltip on an item and on a skill (colour of title, line, dotted separator, background alpha).
6. Chat window with its scrollbar, and the Quick Slot / Status bar.
7. The login/world-select screen (loader/loading bar) and the cursor in several states (point, click, grab, busy).
Take each at game scale 100% (800x600, no resize) as PNG, no recording needed.
- Not found in the audit: a text-input field frame, a progress/loading-bar sprite outside the HP/MP/EXP gauges, a toast/notification sprite (use `Notice3`).

### 2.3 Fonts the game uses
- Verified-ish: community sources say the GMS client draws UI text in Arial and its bold/italic, with Arimo (metric-compatible) used as the open replacement by clones (RustMS PR "draw UI text in Arimo, with Arial's metrics like the original"; GameKiller font thread; RaGEZONE font threads). These are community posts, not Nexon documents: mark as "likely, not officially verified".
- Dotum and Tahoma: not confirmed for GMS by the search. Our overlays use Tahoma (`VitalsOverlay.cs:304`, `AlertRender.cs:137`, `vitals-hud.css:2`); the hub data folder holds `NotoSansKRMedium.ttf` (sprites/hud/font), probably the font the extractor needed for Korean/CJK text. Needs verification by comparing a screenshot of in-game text to Arial/Tahoma renders.
- Numbers are bitmap sprites (see 2.1), so number fonts need no web font: build a `.ms-num` component that composes sprite digits, or a generated `@font-face` from the glyph atlas (later).
- Sources: [Elem8100/MapleStory-GM-Client issue](https://github.com/Elem8100/MapleStory-GM-Client/issues/2), [RustMS PR 100](https://github.com/neeerp/RustMS/pull/100), [RaGEZONE: Changing MapleStory's Font](https://forum.ragezone.com/threads/changing-maplestorys-font.695367/), [GameKiller font tutorial](https://www.gamekiller.net/threads/tut-changing-maplestory-font.86113/page-2).
- Recommendation: UI text `Arimo` (self-hosted woff2, SIL OFL) with `Arial, Arimo, Tahoma, "Segoe UI"` fallbacks; keep Segoe UI only for dense data tables if readability suffers. Owner decision.

## 3. Design-token contract (one source, three outputs)

Single source: `shared/design/tokens/maple.tokens.json` (new; W3C design-tokens format, light and dark values side by side). A build script `scripts/build-tokens.mjs` (Node built-ins only) writes:
1. `shared/design/tokens.css` (web), in `@layer tokens`.
2. `msclassic/apps/chrome-extensions/msclassic-market/ui.generated.js` exporting a CSS string (shadow DOM then calls `sheet = new CSSStyleSheet(); sheet.replaceSync(css); root.adoptedStyleSheets = [sheet]`; one parsed sheet, no per-panel `<style>` copy, and it also works with constructed-sheet Trusted Types since no HTML is parsed).
3. `msclassic/apps/buff-watch/BWatcher/Theme/MapleTokens.xaml` (`ResourceDictionary` of `Color`, `SolidColorBrush`, `x:Double` sizes, `CornerRadius 0`) plus `MapleTokens.cs` constants and `maple.tokens.json` for the GDI+ overlay (overlay reads it at start; replaces the RGB literals in `VitalsOverlay.cs:256-292`).

Contract (names stable across surfaces; `--ms-` prefix is the public API):
- Colour (semantic): `--ms-surface`, `--ms-surface-2`, `--ms-surface-sunken`, `--ms-ink`, `--ms-ink-muted`, `--ms-line`, `--ms-accent`, `--ms-accent-ink`, `--ms-link`, `--ms-good/-warn/-bad/-info` (+ `-bg` via `color-mix`), `--ms-gold`, `--ms-hp/--ms-mp/--ms-exp` and the 4 gauge bands. Authored in oklch for dark/light pairs, with `light-dark()` selecting by `color-scheme`; a fallback `:root[data-theme]` block stays until the support floor allows deletion.
- Space: `--ms-space-1..6` (4 px grid) and `--ms-unit` = 1 game pixel (default 1 CSS px x integer `--ms-scale`); all sprite sizes are `calc(var(--ms-scale) * Npx)` with integer scale (1, 2, 3).
- Shape: `--ms-radius: 0`, `--ms-border: 1px`, and sprite frame tokens `--ms-frame-window`, `--ms-frame-tip`, `--ms-title-bar` as `border-image: url(...) <slice> / <width> round` with `image-rendering: pixelated`. Slices come from Frame2 (13 px corners) and DragBar (8 px caps). Always `border-image-repeat: round` or `stretch` so no half pixels, `border-image-width` an integer multiple of the slice.
- Sprite parts: `--ms-btn-*` (normal/hover/pressed/disabled/focus), `--ms-tab-*`, `--ms-scroll-*`, `--ms-check-*`, `--ms-combo-*`, `--ms-cursor-*`, digit atlases. Paths are variables so the extension can swap in `chrome.runtime.getURL` or data URIs and BWatcher can swap in file paths.
- Focus: `--ms-focus-ring: 2px solid` in a colour with at least 3:1 against both neighbours, offset 2 px; also `:focus-visible` only; in `forced-colors` use `Highlight`.
- Motion: `--ms-dur-press 70ms`, `-hover 140ms`, `-enter 200ms`, `--ms-ease`; sprite animations step with `steps()`; a single reduced-motion switch sets all durations to 0 and disables animated cursor.
- Density: `data-density="compact|cozy|touch"` sets `--ms-control-h` (24 / 32 / 44 px) and `--ms-space-*` multipliers.
- Themes: `data-theme="dark|light|auto"`; the extension maps the page-independent choice to its own host attribute; BWatcher maps to `RequestedTheme`.
- Typography: `--ms-font-ui`, `--ms-font-num`, `--ms-font-mono`, sizes `--ms-text-xs..xl`.
- Compatibility: old names (`--bg`, `--panel`, `--accent`, ...) become aliases to `--ms-*` for one release, so apps migrate gradually; a check in `scripts/check.mjs` counts raw colour literals in app CSS and only lets the number fall (a ratchet like the existing ones).

Generated components: a `maple-ui.css` v2 in `@layer components` containing `.ms-btn`, `.ms-tab`, `.ms-window` (+`__bar`, `__body`), `.ms-scroll`, `.ms-check`, `.ms-select`, `.ms-num`, `.ms-tip`, `.ms-notice`, `.ms-gauge`; sprite atlases built at 1x by a new `hub/tools/build-ui-atlas.mjs` (reads the extract, writes `shared/design/maple/atlas.png` + `atlas.json`; no filtering).

## 4. 2026 best-practice options (use now / later / skip)

Evidence is mostly secondary (blogs and caniuse summaries returned by search); verify against MDN/caniuse before the build step. Support floor for the extension is Chrome 120 (manifest `minimum_chrome_version`).

| Option | Decision | Reason and support evidence |
|---|---|---|
| CSS `@layer` (reset, tokens, base, components, app, utilities) | Use now | Baseline since 2022; ends specificity fights between shared and app CSS; lets apps override cleanly. |
| Container queries | Use now | Baseline (state-of-CSS 2026 overview): window parts resize by their own width (extension panel scale, narrow tiles). |
| `light-dark()` | Use now for colours | caniuse: Chrome 123+, Firefox 120+, Safari 17.5+ (extension floor 120 would need the `data-theme` fallback; keep both). Image form (swap sprite sets) is newer: later. |
| `color-mix()` | Use now | Already used (maple-ui.css, panel.js:53). |
| `oklch()` | Use now for authoring | Perceptually even ramps for hover/press tints; compile to hex in generated outputs for BWatcher. |
| `:has()` | Use now | Already used (panel.js:53); keep to cheap selectors. |
| `<dialog>` and popover API | Use now | Native focus trap, Esc, top layer; replaces custom modals. Popover reported Baseline (one source gives Jan 2025); fine in Chrome 120 for `popover`; check `popover=hint` later. |
| View Transitions (same document) | Use now with guard | Baseline "newly available"; wrap in `@media (prefers-reduced-motion: no-preference)` and feature-test. Cross-document: later (secondary source says Firefox 162 in Dec 2026; unverified). |
| `prefers-contrast` and `forced-colors` | Use now | Needed for sprite UIs: sprites vanish under forced colours; add system-colour fallbacks (`CanvasText`, `Highlight`) and keep real borders on focusable parts. |
| Scroll-driven animations | Later | Search reports Baseline once Firefox 159 shipped (Oct 2026); nice for header shadow only; not needed for the pixel look. Chrome-only code paths avoided in the extension. |
| `subgrid` | Use now | Baseline; aligns label/value rows across `.ms-window` cards and tables. |
| Anchor positioning | Later | Reported Baseline Jan 2026 (Firefox 147); would replace tooltip JS; extension floor Chrome 120 lacks it (125+), so keep JS fallback; adopt for web apps first. |
| Font loading | Use now | Self-host woff2 under `shared/fonts/`, `font-display: swap`, `<link rel=preload as=font crossorigin>` for the UI face only; `size-adjust` fallback to avoid shift; extension fonts via `web_accessible_resources` or skip (use system Arial). |
| `image-rendering: pixelated` | Use now | Already used; add to every sprite element and `border-image` boxes; never combine with fractional scale: whole-number scale only (`--ms-scale` integer, plus `devicePixelRatio` check, snap at DPR 1.25/1.5 with `image-rendering: pixelated` and sizes in multiples of 4 device pixels where possible). |
| 44 px touch targets | Use now (touch density) | WCAG 2.5.5 (AAA) is 44 x 44; 2.5.8 (AA, WCAG 2.2) is 24 x 24 with a spacing exception ([W3C Understanding](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)). Default density 32 px controls with 24 px minimum hit area; touch density 44 px; sprite buttons keep their art size but use a transparent padded hit area. |
| WCAG 2.2 focus appearance (2.4.13, AAA) and 2.4.11 not obscured (AA) | Use now | Draw an HTML focus ring outside the sprite (2 px, 3:1 contrast); AA needs focus not hidden by sticky bars (`scroll-padding`). |
| `@scope` | Skip | Not needed with `@layer`; extra complexity. |
| Container style queries, `if()`, `@function` | Skip | Not Baseline in the extension floor. |
| `:focus-visible`, `accent-color`, `color-scheme` | Use now | Baseline. |
| Skip: animated sprite sheets everywhere | Skip | Only cursor and button press; saves CPU, respects reduced motion. |

## 5. Ordered implementation plan (12 steps max; sizes S/M/L)

1. S: Verification captures and font check. Owner supplies screenshots (section 2.2); decide Arimo vs Tahoma by comparing in-game text. Files: none; deliverable `docs/ui-reference/*.png` (private). Check: owner sign-off on reference sheet.
2. M: Token source and generator. New `shared/design/tokens/maple.tokens.json`, `scripts/build-tokens.mjs`, regenerate `tokens.css` into `@layer`; add aliases for old names. Test: `shared/design/tokens.test.mjs` (every token has dark+light, contrast of ink on surface at least 4.5:1), `node scripts/check.mjs`. Screenshots: re-run the page capture script on one page per suite (hub, Market, Sin Builder, NX Portfolio, Scroll Lab, Potion, Wiki).
3. M: Sprite atlas tool. New `hub/tools/build-ui-atlas.mjs` reads `data/sprites/ui/{Basic,CommonButton,Slider,UIToolTip,Cursor}` to `shared/design/maple/atlas.png` + `atlas.json` (1x, no resampling), with a test that every output pixel equals its source pixel (nearest-neighbour proof) and that sizes are whole numbers. Nexon-credit note in the asset README; the atlas stays in the private data repo, served by the hub (not committed to the public repos).
4. L: Core sprite components in `shared/design/maple-ui.css` v2 (`@layer components`): `.ms-btn` (4 states + focus ring), `.ms-tab`, `.ms-window` with `border-image` from Frame2/DragBar, `.ms-scroll` (VScr3 as `::-webkit-scrollbar` parts for Chromium; `scrollbar-color` fallback), `.ms-check`, `.ms-select`, `.ms-num` (digit sprites for counts). Tests: DOM-free sizing maths in `shared/js/maple-sprite.mjs` + test; add entries to `shared/UI-DATABASE.md`. Screenshots: component gallery page `shared/design/gallery.html` in light/dark, scales 1x-3x.
5. M: Migrate Sin Builder and NX Portfolio to the new parts (largest local CSS), remove duplicated rules, add the raw-colour ratchet to `scripts/check-baseline.json`. Check: `node scripts/check.mjs`, visual diff of two pages.
6. M: Migrate Market, Scroll Lab, Potion Market (remove its own `:root`, `styles.css:4`), Wiki and hub pages; loader switches to the game gauge sprite (`shell.css:298`). Check: same.
7. L: Extension panel. Generate `ui.generated.js`; replace the inline `STYLE` (`panel.js:20-113`) with a constructed `CSSStyleSheet` + `adoptedStyleSheets`; map `--u` scale to `--ms-scale`; remove pill and rounded radii (`panel.js:22, 40, 53-55, 95`); sprites as data URIs in the generated sheet (no new permissions; size budget below). Files: `panel.js`, `banner.js`, new `ui.generated.js`, manifest only if resources are exposed (needs owner OK). Test: extension unit tests plus a Chrome screenshot of the panel and dock on cozy.markets/meso.watch/meowdb.com in dark/light.
8. M: Dock and dialogs in the extension use `<dialog>`/popover and the same `.ms-window`; `prefers-contrast`, `forced-colors`, reduced motion. Screenshots as in 7.
9. L: BWatcher theme. Add `Theme/MapleTokens.xaml` (generated), merge in `App.xaml`, restyle `Card` (radius 0, game frame via 9-slice `NineGrid` Image with `NearestNeighbor`), buttons with sprite states (custom `ControlTemplate` using `Image` + `BitmapInterpolationMode`/`RenderOptions.BitmapScalingMode=NearestNeighbor`), tabs, `ScrollBar` template, custom focus visual; keep Mica optional. Test: `dotnet build`, unit test of the token loader, screenshots via the existing publish script run.
10. M: Overlays (`VitalsOverlay.cs`, `AlertRender.cs`) read generated tokens instead of RGB literals, draw frames from the atlas with `InterpolationMode.NearestNeighbor` and `PixelOffsetMode.Half`, integer scale only. Test: pixel-compare existing overlay render to a golden PNG (add test harness), re-capture with the overlay preview endpoint.
11. S: Tray: same icon set and accent, README; nothing else (OS menu).
12. M: Docs and README screenshots: re-capture all surfaces with one script (`scripts/capture-ui.mjs` driving the Browser pane for web pages, the extension on its three sites, BWatcher via window capture), update each repo README per the "README every commit" rule, including the component gallery and a token table.

Top priority order (most helpful first): 1, 2, 3, 4, then 7 (extension, biggest visible gap), 5/6, 9, 10.

## 6. Risks
- CSP and Trusted Types: web apps render only through `shared/js/view.mjs`; `border-image` and `url()` in CSS are fine, but inline `style` attributes with url() are not (use classes). Extension pages: `script-src 'self'` (manifest.json:180) is unaffected by CSS; the constructed stylesheet avoids `<style>` HTML injection, which helps on host pages that enforce Trusted Types. Host-page CSP can block `data:` images in the shadow root (`img-src`); test on all three sites and fall back to `chrome.runtime.getURL` assets.
- Extension permissions: exposing sprite files requires `web_accessible_resources` for the three host patterns, which makes them fingerprintable by those sites. Prefer data URIs for a small atlas (about 10-30 KB for buttons/tabs/scroll/frames only). Any manifest change needs the owner's OK (`msclassic/AGENTS.md`).
- Nexon credit and licensing: sprites are Nexon's. Keep the atlas and extract in the private data repo, credit Nexon in each README and `CREDITS.md`, never publish the full extract; public repos get screenshots only (owner decision on which atlas parts may be committed).
- File size: atlas must be one small PNG (indexed) per suite, cached `immutable` by hash (but shared server answers stay `private, no-cache`, so serve atlas with ETag); the extension sheet must stay under about 100 KB; the full extract (20,884 PNGs) must never be bundled. Add a size ratchet.
- Pixel perfection: browser zoom and Windows DPI (125/150%) cause fractional scaling and blur; use integer `--ms-scale`, snap to device pixels, and show a note at fractional DPR. WinUI `Viewbox` in BWatcher (MainWindow.xaml:36) scales fractional values: replace with integer steps for sprite regions.
- Accessibility: sprites carry no text or contrast; keep real text on top, 4.5:1 contrast, forced-colors fallback, and avoid text inside bitmaps.
- Scope creep: BWatcher XAML restyling is the largest work item and gives fragile templates; do it after the web and extension pieces are proven.
- Browser support claims above come from secondary web sources and need confirmation on MDN before they are relied on.
