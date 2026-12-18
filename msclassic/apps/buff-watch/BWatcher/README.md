# BWatcher

The Windows companion of **Maple Watch** (the web app that merged Buff Watch and Vitals) (`hub/web/maple-watch.html`). The web app does the watching: it reads the MapleStory window you share, recognises buff icons and learns their countdown. BWatcher adds what a browser cannot do:

| | |
|---|---|
| Live status | Hub, Buff Watch page, game window and start key, updated instantly |
| Buffs | The page's buff list with live status and recorded length |
| Recording | Record the selected buff, stop or cancel, open the recordings folder |
| Start key | Starts a recording when you press your key in the game |
| Alerts | Draws the recast alert over the game in the design from the Overlay designer |
| Tray | Close to tray, start with Windows, one instance |

Every overlay (alert, HP / MP / EXP) draws its pictures through `Services/SharpScale.cs`: whole-number factors use nearest-neighbour, any other factor (133 %, 351 %) is enlarged to the next whole step first and then brought to the exact size, so every game pixel stays a clean block.

## How it stays safe

- The screen is captured by the web page from the window you choose to share (Windows screen capture, with your consent).
- BWatcher never opens, reads or writes the game process, never injects or hooks, and never sends keys or clicks.
- The start key comes from **Raw Input**: Windows gives BWatcher a copy of your own key presses. The game receives them unchanged.
- Alerts are drawn in BWatcher's own see-through, click-through window that never takes focus.
- It talks only to the local hub on 127.0.0.1:8770.

## How it is built

- C# on .NET 10, WinUI 3 (Windows App SDK 1.8) with Mica, unpackaged and self-contained.
- MVVM with CommunityToolkit.Mvvm (partial properties, relay commands), System.Text.Json source generation, `LibraryImport` for Windows calls.
- Live link: one Server-Sent Events stream from the hub (`/api/buffwatch/events`) for page state, start-key arming and alerts. The page receives commands and key presses over the same kind of stream.
- Tray icon from H.NotifyIcon, with a native menu at the pointer.

| File | What |
|---|---|
| `App.xaml.cs` | Start-up, single instance, `--tray` start |
| `MainWindow.xaml` | The window |
| `ViewModels/MainViewModel.cs` | What the window shows, commands back to the page |
| `Services/HubClient.cs` | Event stream and POSTs to the hub |
| `Services/KeyWatcher.cs` | Raw Input start key |
| `Services/AlertOverlay.cs` | The click-through alert window |
| `Services/AppSettings.cs` | Settings in `%APPDATA%\BWatcher\settings.json`, start with Windows |

## Build and install

```powershell
.\publish.ps1
```

Installs to `%LOCALAPPDATA%\Programs\BWatcher` with a Start menu shortcut, and starts it. Needs the .NET 10 SDK to build.
