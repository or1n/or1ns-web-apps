# MapleStory fonts: what the game files show

Findings from the hub's own game extract (`msclassic/apps/hub/data/sprites`):

- `hud/font/NotoSansKRMedium.ttf` is a real font file shipped with the client. It is the Korean-capable text font of the newer client (Noto Sans KR, SIL Open Font License, so it can be used legally).
- Numbers are not a font at all: they are sprite sheets (`hud/fonts/level-no.png`, `item-count.png`, `cooldown-*.png`, `mainbar-*.png`, `statusbar-*.png`, `event-timer.png`) and per-window digit sprites under `ui/` (e.g. `ui/StatusBar`, `ui/UIWindow`). Damage digits live under `effect/`.
- Text drawn by the client (names, quest text, chat, guild, buddy list, cash shop) is rendered at run time from an installed or bundled font, so no per-letter images exist for it. Nexon's "Maple Memo: font change" post confirms the UI font was modified once to fix alignment, so it is a custom or modified face.

Open questions (not yet confirmed from a primary source): which face GMS uses per window, and the exact map-title face. The map-title reader (W4) needs a screenshot of the title at 100 % to match against Noto Sans KR and Arimo.

Decision for the web apps: `--font-game` stays opt-in. Candidates, all open licence: Noto Sans KR (matches the extract), Arimo (metric-compatible with Arial). Digits always use the extracted sprites.

Decision (2026-12-18): Noto Sans KR from the extract is the game face (opt-in `--ms-font-game`, served by the hub from `hud/font/`); Arimo is the fallback; Segoe UI stays for dense tables. Digits stay sprites (`shared/js/maple-num.mjs`).
