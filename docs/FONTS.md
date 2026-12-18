# MapleStory fonts: what the game files show

Findings from the hub's own game extract (`msclassic/apps/hub/data/sprites`):

- `hud/font/NotoSansKRMedium.ttf` is a real font file shipped with the client. It is the Korean-capable text font of the newer client (Noto Sans KR, SIL Open Font License, so it can be used legally).
- Numbers are not a font at all: they are sprite sheets (`hud/fonts/level-no.png`, `item-count.png`, `cooldown-*.png`, `mainbar-*.png`, `statusbar-*.png`, `event-timer.png`) and per-window digit sprites under `ui/` (e.g. `ui/StatusBar`, `ui/UIWindow`). Damage digits live under `effect/`.
- Text drawn by the client (names, quest text, chat, guild, buddy list, cash shop) is rendered at run time from an installed or bundled font, so no per-letter images exist for it. Nexon's "Maple Memo: font change" post confirms the UI font was modified once to fix alignment, so it is a custom or modified face.

Open questions (not yet confirmed from a primary source): which face GMS uses per window, and the exact map-title face. The map-title reader (W4) needs a screenshot of the title at 100 % to match against Noto Sans KR and Arimo.

Decision for the web apps: `--font-game` stays opt-in. Candidates, all open licence: Noto Sans KR (matches the extract), Arimo (metric-compatible with Arial). Digits always use the extracted sprites.

Decision (2026-12-18): Noto Sans KR from the extract is the game face (opt-in `--ms-font-game`, served by the hub from `hud/font/`); Arimo is the fallback; Segoe UI stays for dense tables. Digits stay sprites (`shared/js/maple-num.mjs`).

## Map title and minimap (own capture, 2026-12-18)

Captured from the running client (window client 2732x1536 = the 1366x768 UI at 200 % Windows scale, so every game pixel is a 2x2 block), in `msclassic/apps/hub/data/research/game-captures/` (private, git-ignored):

- The minimap title is two lines, street name above map name ("Victoria Road" / "Ellinia"), drawn in pure white (255,255,255) with a one-pixel-offset shadow (82,117,156) over the window fill (153,187,204). Edge pixels are anti-aliased, so a white threshold of 235 splits curved letters; a threshold of 185 keeps them whole.
- Measured at 2x: cap/ascender line 18 px tall, x-height 14 px, letters 1 px apart (touching pairs such as "Vi" merge, the arch of "n" and the bowl of "d" can split).
- The face is a smooth proportional sans (Arial/Tahoma-like), not the bitmap-looking face of the window caption "MINI MAP", which is drawn in a small pixel font. The exact family was NOT identified: Noto Sans KR from the extract was not matched letter by letter, because the capture is a screenshot, not the font file.
- Therefore the W4 reader (`msclassic/apps/hub/formulas/map-title-reader.mjs`) does not match glyph pictures. It measures each glyph (reaches the cap line, drops below the baseline, narrow or wide) and matches the shape sequence of both lines against `game/maps.json`; on this capture it returns exactly one map (Ellinia, Victoria Road).
- Chat text, the quick slot hotkeys and the status bar numbers (sprites) were captured too (`chat-scrollbar-100.png`, `quickslots-100.png`, `statusbar-100.png`); the per-window UI face comparison against the atlas is still open.
