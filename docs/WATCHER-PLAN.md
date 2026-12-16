# One Watcher: Vitals and Buff Watch as a single app (plan, 2026-12-16)

You asked for one watcher instead of two: one place to choose what to watch, one screen share, one set of overlays.

## Where we are

| | Buff Watch | Vitals |
|---|---|---|
| Page | `hub/web/timers.html` (`js/timers-page.mjs`) | `hub/web/vitals.html` (`js/vitals-page.mjs`) |
| Reads | buff icons and their countdown from the shared game window | HP, MP and EXP numbers from the status bar footer (`formulas/vitals.mjs`) |
| Overlay | `BWatcher` alert window (`AlertOverlay.cs`), recast alerts, optional key press (`/api/buffwatch/press`) | `BWatcher` Maple-style HUD (`VitalsOverlay.cs`), design from `formulas/vitals-layout.mjs` |
| Maths | `formulas/` buff timers | `formulas/exp.mjs` (EXP per hour, time to level) |
| Capture | its own screen share | its own screen share |

Two pages, two screen shares, two overlays, two sets of settings. Both already run through the same hub and the same BWatcher.

## The target

One page, `Watcher` (`/hub/watcher.html`), one screen share, a list of **watch areas**. Each area has a reader (what it understands), rules (what it should do) and an overlay (what you see).

| Watch area | Reads | Rules and overlays |
|---|---|---|
| Buffs | the buff icon row (today's Buff Watch reader) | pick which buffs to watch; recast alert N seconds before it ends |
| Footer | HP, MP, EXP (today's Vitals reader) | HP/MP bars; alert when HP or MP falls below a % or an absolute value; EXP per hour; time to level; the Maple-style HUD |
| Map | the map name at the top left of the window | shows the current map; EXP per hour and time per map; later: kills per map |

Rules look the same everywhere: **when** (a reading crosses a value), **then** (show an alert, play a sound, optionally press a key), with a cool-down so it never repeats too fast.

## Steps

1. **W1 One page.** A `Watcher` page that hosts the two existing readers as areas (no new reading code), one screen share, one settings store (`central-store`), one design for the overlay. Old pages redirect to it. Done when both old features work from the new page and the two old pages are deleted.
2. **W2 One overlay program.** BWatcher draws every overlay from one design file, one window set, and shows the areas you switched on.
3. **W3 Rules.** A small rule list per area: HP below 50 % or below 800, MP below 30 %; the action is an alert and, only if you switch it on, a key press for a potion. Each rule has its own key, cool-down and a maximum number of presses per minute, and a visible stop switch.
4. **W4 Map name.** Extract the minimap window and its text font from the game client (the same method used for the status bar font), read the top-left title by matching glyphs, then correct it against the 'maps.json' list of real map names. Show the map in the HUD and keep time per map.
5. **W5 Tidy.** Delete the old pages and routes, update `MAP.md` and the roadmap.

## Risks you should know

- **Pressing keys for you is the step that looks like a bot.** Many online games forbid automatic input. The watcher reads the screen you share and shows alerts, which is the safe part; the optional auto key press is yours to decide on, so it ships off by default, limited, and with a stop switch. I cannot check the game's current rules for you; read them before you switch it on.
- Reading the map name needs sprites and a font that are not extracted yet (the footer and buff fonts are). That is the only step that needs new game data.
