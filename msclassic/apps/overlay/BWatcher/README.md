# BWatcher

A transparent, click-through text overlay for any window. It follows that window, scales with it and draws the alerts from the local hub (the Buff Watch page sends them).

- It does not read or write other programs' memory, does not hook input and does not send keys.
- Set the window to sit over in `bwatcher.json` (`windowTitle`).
- Build: `dotnet build -c Release`. Run `bin/Release/net8.0-windows/BWatcher.exe` next to `bwatcher.json`.
- The text design is made on the hub page `/hub/overlay.html`.
