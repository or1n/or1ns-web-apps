# Builds BWatcher and installs it for the current user (no admin prompt): %LOCALAPPDATA%\Programs\BWatcher\BWatcher.exe
# with a Start menu shortcut. "Start with Windows" is a switch inside the app.
#   .\publish.ps1             build and install, then start it
#   .\publish.ps1 -BuildOnly  build into dist\ only
param([switch]$BuildOnly)
$ErrorActionPreference = "Stop"
$here = $PSScriptRoot
$out = Join-Path $here "dist"
$log = Join-Path $here "dist-build.log"
"Building BWatcher..."
dotnet publish "$here\BWatcher.csproj" -c Release -r win-x64 -p:Platform=x64 -o $out *> $log
if ($LASTEXITCODE -ne 0) { Get-Content $log | Select-String ": error " | Select-Object -First 10; throw "build failed, see $log" }
if ($BuildOnly) { "Built: $out\BWatcher.exe"; return }
$dest = Join-Path $env:LOCALAPPDATA "Programs\BWatcher"
Get-Process BWatcher -ErrorAction SilentlyContinue | Where-Object { -not $_.Path -or $_.Path -like "$dest*" } | Stop-Process -Force
Start-Sleep -Milliseconds 800
New-Item -ItemType Directory -Force $dest | Out-Null
Copy-Item "$out\*" $dest -Recurse -Force
$sh = New-Object -ComObject WScript.Shell
$l = $sh.CreateShortcut((Join-Path ([Environment]::GetFolderPath("Programs")) "BWatcher.lnk"))
$l.TargetPath = Join-Path $dest "BWatcher.exe"; $l.WorkingDirectory = $dest; $l.IconLocation = Join-Path $dest "Assets\bwatcher.ico"
$l.Description = "BWatcher: companion window for Buff Watch"; $l.Save()
Start-Process (Join-Path $dest "BWatcher.exe")
"Installed and started: $dest\BWatcher.exe (Start menu: BWatcher)"
