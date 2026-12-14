# Overlay trackers: screen sources and design

Every tracker reads the game window only. That means screen capture plus template matching. Nothing is injected, no memory is read and no input is sent. The sources below come from the client files (client 779, `C:/Nexon/Library/maplestorycw/appdata/Data`, read-only). They were extracted by `hub/tools/wz/extract-hud.mjs` into `hub/data/game/hud.json`, and the new images are in `hub/data/sprites/hud/`. Paths in this document are relative to `hub/data/` unless they start with a game folder (`UI/...`, `Item/...`).

Tools added in `hub/tools/wz/`:
- `extract-hud.mjs` builds `hud.json` and `sprites/hud/` (layouts, fonts, overlays, buffs, potions, trade flags, the client font).
- `dump-img.mjs <dir> <img> [path] [depth]` prints any `.img` tree with canvas size, origin and links.
- `find-nodes.mjs <dir> <regex> [imgRegex]` searches node paths in every `.img` of a folder.
- `scan-trade-flags.mjs` counts trade flags over all items and equips. The output is summarised under the cash inventory section below.

Log: `web-apps/data/logs/wz-hud.log`.

## 0. Shared rules for reading the screen

- **Origins.** A canvas is drawn at `parent position - origin`. For example, `layer:gaugeHp` has origin (-224,-56), so it sits at x=224, y=56 inside the classic status bar. All `hud.json` canvases keep the raw origin.
- **Scale.** The client draws its UI at 1:1 in the client resolution. The window can be stretched to the screen, so every reader first finds a fixed anchor and derives `k = seen width / file width`:
  - classic bar: `backgrnd`, 800x73;
  - StatusBar3: `mainBar/status/backgrnd`, 198x37;
  - inventory window: `Item.img/backgrnd`, 209x289.

  Each glyph or gauge is then scaled by `k` before matching. This is the same idea as Buff Watch's `ICON_PX`, applied to fixed UI art instead of guessed icon sizes.
- **Bitmap fonts versus text.** HUD numbers use bitmap digit fonts, and `hud.json fonts` holds 15 sets with 168 glyphs. Those can be read exactly by per-glyph template matching. Text is drawn with the client font instead: names, job, meso amount, the buff countdown and tooltips. That font is `UI/Font/NotoSansKRMedium.img`, a raw OpenType font extracted to `sprites/hud/font/NotoSansKRMedium.ttf` (6.2 MB). Text needs glyphs rendered from that font at the client size, or learned glyphs as Buff Watch does now.
- **Glyph reader.** Use one algorithm for every bitmap font:
  1. Crop the number box from the layout vector.
  2. Binarise on the glyph colour: the alpha mask of the atlas glyph gives the expected pixels.
  3. Split the box into columns of glyph-width.
  4. Score every glyph of the font by NCC at ±1 px, and take the best one.
  5. Accept only when the best score is ≥ 0.9 and beats the runner-up by ≥ 0.05.

  The glyph widths are known (for example `statusbar-gauge`: digits 5x7, `[` 5, `]` 4, `/` 5, `%` 7, `.` 3, `,` 4), so the next glyph's x is `x + width + spacing`. The spacing (0–1 px) must be measured once on a screenshot.
- **Gauge fill rule (assumed, verify once).** The client draws the gauge layer cropped to `floor(W * cur / max)` pixels:
  - HP and MP: W = 105 on the classic bar, 171 on StatusBar3, 141 on status800.
  - EXP: W = 115 on the classic bar, or `EXPBar/<width>/layer:gauge` on StatusBar3 (784, 1008, 1264, 1350 or 1904).

  Reading the fill: walk the gauge row from the left and find the last column whose colour matches the gauge layer's colour at that column. That gives `ratio ≈ px / W`. This is the fallback when the digits are hidden or blurred. With numbers visible, the digits are exact and the gauge is only a cross-check.

## 1. Buff icons in the top-right duration area

### Sources

| What | Game source | Size, origin | File |
|---|---|---|---|
| Slot frame behind each buff | `UI/BuffIcon.img/IconBase/0` | 32x32, (0,0) | `sprites/ui/BuffIcon/IconBase/0.png` |
| Greying as the buff runs out | `UI/SkillIcon.img/CoolTime/0..15` | 32x32, (0,0), 16 frames | `sprites/ui/SkillIcon/CoolTime/<k>.png` |
| Stacking timer shade | `UI/SkillIcon.img/StackTime/0..15` | 32x32, (16,16) | `sprites/ui/SkillIcon/StackTime/` |
| Disabled cover | `UI/SkillIcon.img/Disable/0` | 32x32, (16,16) | `sprites/ui/SkillIcon/Disable/0.png` |
| Skill buff icon | `Skill/<job>.img/skill/<id>/icon` (in `Packs/Skill_00000.ms`) | 32x32 | `sprites/skills/<id>/icon.png` |
| Item buff icon | `Item/Consume/0200.img/0<id>/info/icon` (with shadow) | 26x28 to 27x30, origin (-4,29) or (-3,30) | **new:** `sprites/hud/buff-items/<id>.png` (41 files) |
| Item icon without shadow | `.../info/iconRaw` | 25x25 to 27x27 | `sprites/items/iconRaw/<id>.png` |
| Countdown digits (minutes, seconds) | **not a bitmap.** Drawn with the client font NotoSansKRMedium | — | `sprites/hud/font/NotoSansKRMedium.ttf` |

The `CoolTime` frames are a dark mask that fills the icon from one edge (frame 8 covers about half). So the greyed share reads the elapsed fraction in 1/16 steps: `left ≈ duration * (1 - k/16)`. That gives ±6% of the duration even when no digits show.

No digit sprites for buff time exist in `UI/*.img`. I searched every UI image for buff, cool, remain and time nodes, and the only digit sets are the quick-slot cooldown, item count, level, gauge and event-timer fonts. That matches what Buff Watch sees: whole minutes small in the bottom-left over 60 s, and big seconds in the middle from 59 to 5 s. The client renders both as text.

### Buff catalogue (`hud.json buffs`)

- **51 timed skills** from `skills.json`, each with `timeSec` per level, `cooltimeSec` per level and its icon. Examples:
  - Haste 4101001: 100–240 s
  - Claw Booster 4101000: 100 s at level 1, +10 s per level
  - Iron Body 1001000: 300 s at level 1, +15 s per level
  - Bless 2301003, Meditation, Magic Armor, Soul Arrow, Focus, Rage, Iron Will

  Some entries with `time` are debuffs placed on monsters, not self buffs: Slow, Threaten, Disorder, Cold Beam, Thunder Bolt (time 2000) and Amazon's Judgement. The tracker must keep a self-buff allow-list.

  Skills 1001 Recovery and 1002 Nimble Feet (beginner, `Skill/000.img`) have no icon in the .wz files or in sprites/skills, so their `icon.sprite` is null.
- **41 timed items** from `items.json` (`spec.time` in ms, converted to seconds). The duration is `timeSec`. Examples:
  - Warrior, Magic, Sniper, Dexterity and Speed Potion: 600 s
  - Supreme potions: 900 s
  - Cider, Drake's Blood, foods: 300–600 s
  - GM, Inkwell and Invasion blessings: 3600 s
  - EXP coupons: 900 s

  The shared cooldown is in `info.useCooldown` and `useCooldownSharedItemID`. For example, Power Elixir has 30 s shared with 2000004.

### How it works today (hub `web/js/timers-page.mjs`, not BWatcher)

- The browser page captures the game with `getDisplayMedia`.
- It matches each buff as a 24x24 grey NCC template inside a user-set area. The icon size is searched from 16 to 72 px.
- Templates come from a recording of each buff, one look per second, or from the skill/item icon file until a recording exists.
- The remaining time comes from learned digit glyphs. These are the difference from the fresh icon, in `MINBOX` (bottom-left 50%) and `SECBOX` (centre 64%), learned per icon size and shared across buffs.
- The page posts its state to `/api/buffwatch/state`.
- BWatcher (C# WinUI 3) only does three things: it watches the start key (Raw Input plus `GetAsyncKeyState`), it reads the state and alerts from the hub (`HubClient`, `http://127.0.0.1:8770/`), and it draws the alert overlay (`AlertOverlay`, `AlertRender`). BWatcher itself reads nothing from the screen.

### Improvements

1. **Seed templates from the files, not from recordings.** The slot is `IconBase` (32x32) with the skill icon or item `info/icon` on top, composed at the origin offsets. Add each `CoolTime/k` mask to get the 16 shading states. That produces all 17 looks of every buff before the first cast, so recordings become optional. The match is NCC, so the scale `k` from the anchor is enough.
2. **Read the minutes and seconds from the real font.** Rasterise `0`–`9` of NotoSansKRMedium at the client pixel size: about 9 px for minutes and about 16 px for seconds. Measure both once on a screenshot. Use the rendered digits as the glyph library, so no per-size learning is needed. Keep the learned glyphs as a fallback for blur and outline.
3. **Use the shade as a third clock.** The `CoolTime` frame index k gives `left = dur*(1-k/16)`. This combines with the digits for a sure time when the digits are partly hidden.
4. **Map icon → id → duration.** With `hud.json buffs`, a matched icon tells the skill or item id and its per-level duration. The level comes from the first full cycle: duration seen ≈ `timeSec[level]`.

Feasibility: 95% (it already works; these steps remove the recording step).

## 2. Skill cooldowns

| What | Source | Notes |
|---|---|---|
| Quick-slot cooldown wipe | `UI/QuickSlot.img/skillCooldownEff/0..15` | 32 px wide. Frame k is `32-2k` rows high, with origin (0,-(2k-1)): a top-down wipe. |
| Quick-slot cooldown seconds | `UI/QuickSlot.img/skillCooldownNumber/0,1,2/0..9` | Three sizes: 8x11, 9x12 and 10x13 (1 is narrower). Atlases are in `sprites/hud/fonts/cooldown-{small,medium,large}.png`. |
| Skill window cooldown | `UI/Skill.img/cooltime/0..15` | 32x32, origin (16,16). |
| Item cooldown | `UI/Item.img/cooltime/0..15` | Same wipe, for Power Elixir and other items with `useCooldown`. |
| Cooldown values | `skills.json levels[n].cooltime` | 9 skills: Rush, Critical Recovery, Nimble Recovery and others. |

- **Reader:** find the skill icon in the quick-slot grid (`QuickSlot.img/layer:backgrnd`). Read the seconds with the cooldown font at the three sizes, choosing the size from `k`. Cross-check with the wipe height: `left ≈ cool * (16-k)/16`.
- **Hub API:** new `POST /api/trackers/cooldowns {id, left, at}`. Overlays reuse `/api/overlay/alert` with the text "Rush ready".
- **Overlay:** a ready flash when a watched skill reaches 0.
- **Feasibility:** 85%. The digits are bitmap and exact. It only works for skills placed in the quick slots, and few Classic skills have cooldowns.

## 3. Status bar: HP, MP, EXP, level, name, job

There are two HUD layouts in the files. Check one screenshot to see which one Classic uses: the classic 800-wide bar or the StatusBar3 split bar. A detector can match both backgrounds.

### Classic bar (`UI/StatusBar.img`, positions inside the 800x73 bar)

| Item | Source | Position and size |
|---|---|---|
| Bar | `backgrnd` 800x73, `backgrnd2` 808x73 | bottom of the screen |
| HP gauge | `gauge/layer:gaugeHp` | x 224, y 56, 105x14 |
| MP gauge | `gauge/layer:gaugeMp` | x 332, y 56, 105x14 |
| EXP gauge | `gauge/layer:gaugeExp` | x 445, y 56, 115x14. The EXP box LT (444,55), RB (561,71). |
| Number boxes | `gauge/vector:posNumberHp` (239,45), `posNumberMp` (350,45), `posNumberExp` (470,45) | text "[cur/max]" and "123456[12.34%]" |
| Number font | `gauge/number/0..9 [ ] slash % . ,` | digits 5x7. Atlas `sprites/hud/fonts/statusbar-gauge.png`. |
| Level | `lvNumber/0..9` (= `Basic.img/LevelNo`) 11x13 | drawn at `vector:posNumberLv` (56,49) |
| Job | client font | `vector:posJob` (88,40), box `JobNameLT` (88,40) to `JobNameRB` (212,54) |
| Name | client font | `vector:posName` (88,54) |
| Low HP/MP flash | `alertHP/0..1`, `alertMP/0..1` | 109x18 at (223,54) and (331,54), 130 ms frames |
| Buttons | `button:CashShop` (578,38), `Menu` (652,38), `Shortcut` (726,38), `Mailbox` (578,11), `Equip` (621,10), `Inven` (651,10), `Stat` (681,10), `Skill` (711,10), `Key` (741,10), `QuickSlot` (771,10) | ids 20000–20010 |

### StatusBar3 (`UI/StatusBar3.img/mainBar`)

| Item | Source | Size and origin |
|---|---|---|
| Status box (wide screens) | `status/backgrnd` | 198x37, (-2,-24) |
| Status cover | `layer:cover` | 204x70 |
| HP gauge | `gauge/hp/layer:0` | 171x13 at (24,28) |
| MP gauge | `gauge/mp/layer:0` | 171x13 at (24,44) |
| Gauge digits | `gauge/number/0..9` | 7x9, plus `\` (the slash) |
| Level digits | `lvNumber` | 7x10 |
| Status box at 800x600 | `status800` | gauges 141x13 |
| EXP bar | `EXPBar/<800,1024,1280,1366,1920>/layer:gauge` | x 15, y 25, 7 px high |
| EXP digits | `EXPBar/number` | 7x9 with `[ ] % . ,` |

All atlases are in `sprites/hud/fonts/mainbar-*.png`.

### Reading

- HP and MP come from the digits, which give exact current and max values. The gauge fill is the fallback.
- EXP comes from its digits as "exp [pct%]", which is exact. With only the gauge, the fill gives about 1/115 of a level on the classic bar, or 1/784–1/1904 on StatusBar3.
- Level comes from the level glyphs and is exact.
- Name and job are font text. Render NotoSansKRMedium at the client size, then OCR by glyph matching. The job names come from `skills.json jobBook` and similar sources, which is a closed list, so the job can be matched as a whole word image. The name is open text. Use a one-time "read my name" step that the user confirms, then match the whole word.

## 4. Trackers

Each tracker posts a small JSON to a new hub route, then shows an overlay through the existing alert pipe (`/api/overlay/alert`) or a new persistent panel. The routes are not built yet: another agent owns the hub routes. The names below are proposals.

### 4.1 EXP per hour, % per hour, time to level — 90%

- **Source:** EXP digits plus level glyphs from section 3, sampled every 2 s.
- **Maths:**
  - Over a sliding window of 5 and 30 minutes: `rate = Δexp / Δt`.
  - At level-up, the EXP resets. Add `expToNext(oldLevel) - lastExp` from `formulas/game-tables.mjs expToNext`.
  - `%/h = rate / expToNext(level) * 100`.
  - `ETA = (expToNext(level) - exp) / rate`.
  - Ignore a single drop below the last value. That is a death: log the EXP loss and cross-check with `deathExpLoss`.
- **API:** `POST /api/trackers/exp {level, exp, pct, at}`, and `GET /api/trackers/session`.
- **Overlay:** a small panel: "+412k/h · 18.3%/h · level in 3h12".
- **Pros:** exact digits, clear maths.
- **Cons:** the digits are tiny (5x7 or 7x9), so blur from window scaling can confuse 3/8 and 5/6. The gauge cross-check catches that.

### 4.2 HP and MP alerts with potion advice — 90%

- **Source:** HP and MP digits (or gauge fill), plus the client's own `alertHP` and `alertMP` flash (109x18) as a free "low" signal.
- **Maths:** alert when `cur/max < threshold`, which is a setting. Potion advice uses `hud.json potions` (57 HP/MP items with `hp`, `mp`, `hpR`, `mpR` and price): choose the cheapest potion that covers `max - cur` without much waste, from the stock seen in 4.4. Cost per hour = use rate × price.
- **API:** `POST /api/trackers/vitals {hp, hpMax, mp, mpMax, at}`. Alert through `/api/overlay/alert`.
- **Overlay:** "HP 23% · use White Potion (stock 214)".
- **Pros:** exact. The client flash is a second source.
- **Cons:** the alert lags by one sample (about 0.2 s if fast-polled).

### 4.3 Meso tracker (gain per hour) — 60%

- **Source:** the meso amount in the inventory window. It is drawn with the client font, right-aligned to `Item.img AutoBuild/vector:Meso` (166,268) inside the 209x289 window, next to `button:Coin` (8,268).
- **Visibility:** the meso amount only shows while the inventory is open, so the tracker reads it whenever the inventory is visible. The window is found by matching `Item.img/backgrnd`.
- **Maths:** `Δmeso / Δt`. Show the time since the last read.
- **Other sources:** Storage `vector:myMeso` and Trade `myMeso` follow the same rule.
- **Pros:** gives the farming income.
- **Cons:** the text is in a TrueType font, which needs rendered-glyph OCR. It can only be read while the inventory is open, and shop or trade spending pollutes the rate (flag big drops as "spent").

### 4.4 Potion stock and use rate — 75%

- **Source:** quick-slot or inventory potion icons with their stack count. The count uses the bitmap font `Basic.img/ItemNo/0..9` (8x11, 1 is 5x11; atlas `sprites/hud/fonts/item-count.png`) at the bottom-left of the 32 px icon.
- **Icons:**
  - the `iconRaw` that slots draw: `sprites/items/iconRaw/<id>.png`;
  - `info/icon`: `sprites/hud/potions/<id>.png` (57 new files).
- **Inventory layout:** the Use tab is `Tab/enabled/1` at (38,23). The grid is `pos/slot_col` 5 × `slot_row` 6, starting at `slot_pos` (8,50) with spacing 4/2.
- **Maths:** `use/h = -Δcount / Δt`, ignoring increases (purchases). `runs out in = count / use rate`.
- **API:** `POST /api/trackers/stock {id, count, at}`.
- **Overlay:** "White Potion 214 · 180/h · 1h11 left".
- **Pros:** exact bitmap digits.
- **Cons:** the potion must be on a visible quick slot or in the open inventory.

### 4.5 Skill cooldowns — 85%

See section 2.

### 4.6 Buff tracking — 95%

See section 1. The current hub implementation stays. The improvements are file-seeded templates, font-rendered digits and the shade clock.

### 4.7 NX / cash inventory with tradeable state — 45%

**Art:**
- The cash tab is `Item.img/Tab/enabled/4` at (137,23).
- The cash marker drawn on a cash item icon is `Item.img/Cash` (13x13, origin (13,13)).
- Other marks: `timeLimit/0` 11x11 (time-limited), `expired/0`, `Equipped` 12x12, `Barrier`, `releaseKey`.
- The Cash Shop locker is `CashShopUI.img/cashLocker`: `backgrnd` 269x146 and `canvas:itemSlot` 225x73 per row, with the list starting at `vector:list_lt` (183,460).
- Storage marks untradeable slots with `Storage.img/Trunk/tradeBlock` (32x32).

**Data** (from `scan-trade-flags.mjs` over 5,604 items and equips):
- 3,147 cash items. Of these, 3,136 have no trade flag.
- 3 have `tradeBlock` (5120097, 5120098, 5120099).
- 2 have `cashTradeBlock` (1007741, 1007742).
- 5 have `timeLimited` and 1 has `notSale`.
- Across all items: `tradeBlock` 93, `accountSharable` 130, `notSale` 127, `quest` 178, `only` 11, `timeLimited` 125.
- **No item has `equipTradeBlock` or `tradeAvailable`.** "Untradeable after use" or "after equip" is therefore a server rule, not a client data flag. The inventory draws no trade icon; only the tooltip says it.

**Reader:**
1. Match each cash slot icon against the item icon files to get its id.
2. Look up `tradeBlock`, `cashTradeBlock` and `accountSharable`, which give the "tradeable from data" state.
3. The "used / equipped since" state cannot be seen in the slot. It needs either reading the tooltip text (font OCR on `UIToolTip`, hover only) or a user tag kept in the hub.

**API:** `POST /api/trackers/cash {slots:[{id, qty}], at}`.
**Overlay:** a list in the hub page, not in-game.
**Pros:** the id and flags are exact from the files.
**Cons:** the post-use state is not readable without tooltip OCR, and 3,147 icons make a large search set (restrict it to the cash range of ids).

### 4.8 Level, name and job — level 98%, job 80%, name 60%

- **Level:** bitmap glyphs, exact.
- **Job:** font text from a closed list, matched as a whole word.
- **Name:** font text that is open-ended. Do a one-time confirmed capture, then match the word image.
- **API:** `POST /api/trackers/character {name, job, level}`.
- **Use:** these values key every other tracker per character.

### Other trackers worth adding

| Tracker | Source | Maths | Feasibility | Pros | Cons |
|---|---|---|---|---|---|
| Kill rate | EXP jumps: each kill adds a fixed mob EXP (`mobs.json`), so ΔEXP / mobExp = kills. Damage numbers (`effect/BasicEff No*`, already extracted) only as a hint. | kills/h, EXP per kill | 70% | No new art needed. Shows the map's real efficiency against `timedReady` and spawn capacity in game-tables. | Party EXP split and bonus EXP blur the count. |
| Drop rate | Pick-up lines in the chat log (client font). Inventory count changes per item id. | drops per 100 kills | 40% | Valuable for farming. | Needs font OCR of chat, or an open inventory. |
| Party HP | `PartyHP.img/GaugeBar` (bar 63x7, `gauge` 1x7, graduation 69x13) beside each party name | fill ratio per member | 75% | Simple gauge read, so healers can be warned. | Only shows when the party HP window is on. The names are font text. |
| Session summary | All the above | totals: time, EXP, levels, meso, potions used and their cost, buffs recast | 90% (once the others exist) | One end-of-session card in the hub. | Depends on the other trackers. |
| Event or map timer | `Event.img/timer1` (83x76, digits 6–10x12, `offsetMin` (21,18), `offsetSec` (45,18); atlas `event-timer.png`) | exact time left | 90% | Bitmap digits, exact. | Only on timed maps. |
| Death and EXP loss | EXP drop plus HP 0 | `deathExpLoss(level, luk)` | 85% | Explains a bad EXP/h. | Rare event. |

## 5. Extending BWatcher (not changed here)

BWatcher today is an input watcher plus an overlay. The screen reading happens in the hub page. Two options:

1. **Keep reading in the browser.** Recommended, about 70% confidence.
   - Add a HUD reader module next to `timers-page.mjs`, for example `web/js/hud-reader.mjs`, that loads `hud.json` and the atlases and reads the status bar from the same shared stream.
   - It posts to `/api/trackers/*`.
   - BWatcher only gains new alert kinds in `Models.cs` (`OverlayAlert` with a `Kind`: vitals, cooldown, stock) and a persistent panel in `AlertOverlay`.
   - Pros: one capture, the same code path that already works, testable maths in `.mjs`.
   - Cons: the browser tab must stay open and shared.
2. **Read in BWatcher.** About 30% confidence.
   - Add `Services/ScreenReader.cs` using Windows.Graphics.Capture on the game window: no injection, the same API OBS uses.
   - Load `hud.json` and the atlases.
   - Run the glyph reader and gauge fill in C#, and post to the hub with `HubClient.PostAsync`.
   - Pros: no browser needed, lower latency.
   - Cons: duplicates the buff logic in a second language, and the window-capture permission has to be handled.

Either way, the hub needs new routes (`/api/trackers/{exp,vitals,stock,cooldowns,cash,character,session}`) and a trackers page. Neither exists yet. They belong to the hub owner.

## 6. What cannot be read exactly

- **Buff countdown, meso amount, character name, job, chat and tooltips:** these are client-font text, not bitmaps. They need font-rendered OCR (NotoSansKRMedium is extracted) and will be about 90–98% accurate, not exact.
- **"Untradeable after use or equip" on cash items:** this is not in the client data (no `equipTradeBlock` or `tradeAvailable` anywhere) and has no slot icon.
- **Which HUD (classic StatusBar or StatusBar3) Classic uses, the exact digit spacing, and the gauge rounding rule:** these must be confirmed on one screenshot.
- **The meso amount:** visible only while the inventory window (or storage or trade) is open.
- **Skill levels:** not shown on the HUD. They are inferred from the observed buff duration (section 1, improvement 4) or read from the skill window (`Skill.img entry/posLevel` (40,19), font text).

## 5. Confirmed layout (user screenshots, 2026-12-13)

Preset: **1366 x 768 (Full Screen)** and **3840 x 2160 (Full Screen)**, UI Size **Default Ratio**. Both look identical (scaled). Other resolutions and UI sizes come later.

The bottom bar is the classic StatusBar layout. Left to right:

- **LV. badge**: orange digit tiles (e.g. `49`).
- **Job and name**: two lines, job on top (`Assassin`), IGN below (`Skid`).
- **HP / MP / EXP**: label, then `[current/max]` in green. EXP shows `amount [xx.xx%]`. Each has a gauge below, red, blue and yellow.
- **Quick menu buttons**, left to right: Mailbox (Maple Home Delivery), Equipment Inventory, Item Inventory, Character Stat, Skill Inventory, Key Bindings, and the arrow that shows or hides the quick slots.
- **Three big buttons**: CASH SHOP, MENU and SHORT CUT.
  - MENU opens upward: Change Channel, Key Bindings, Game Option, Report, Logout, Exit Game.
  - SHORT CUT opens upward: Character Info, Item, Equipment, Char.Stats, Skills, Party, Guild, Quest, Crafting, Maple Chat, Maple Social, Mailbox.
- **Quick slots** sit above the right of the bar: a 4 x 3 grid with key letters top-left and item counts bottom-left (e.g. `82`, `43`, `600`). They can show item stock and cooldowns.

Item Inventory window:

- Tabs: Equip, Use, Set Up, Etc, Cash, Deco. The active tab is pink.
- 5 columns. The count is shown bottom-left in outlined digits (e.g. `698`, `100`).
- Mesos bar at the bottom: a coin icon, a white field with the right-aligned amount with commas, and the `MESOS` label.
- Deco tab = wearable cash items. Marks bottom-right: **A** (purple, "acquired/worn" = not tradeable) and **C** (red). Both are in the game files.

Relative anchors: find the LV badge or the CASH SHOP button by template, then every other element is at a fixed offset. Find the inventory by its title bar, then the tabs, grid and mesos bar are at fixed offsets.

## 6. To do (all from game sprites, no injection)

- [ ] Template set from `data/sprites/hud`: LV digits, status digits, gauge ends, tab on/off, A/C marks, coin, MESOS label, quick menu icons, big buttons, menu rows.
- [ ] `hud-reader.mjs`: anchor search, then read LV, job, IGN, HP/MP/EXP (digits plus gauge fill), mesos and quick-slot counts.
- [ ] Inventory reader: active tab, slot icons matched to `data/icons/game`, counts, and A/C state, written to the hub item records.
- [ ] Trackers 4.1 to 4.7 on top of the reader, in the hub timers page and BWatcher alerts.
- [ ] Maple-look UI kit in `shared`: game window frames, tabs, buttons, digit fonts, gauges, cursors and colours from the sprites, for web apps, C# trays and overlays.
- [ ] Use game icons and sprites in every app (items, skills, buffs, mobs, maps), credited to Nexon.
- [ ] Later: other resolutions and UI sizes.
