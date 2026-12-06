# Builds both trays (one exe, two suites) and installs them for the current user: no admin prompt, nothing in Program Files.
#   .\publish.ps1            build and install to %LOCALAPPDATA%\Programs\MSClassicTray, Start menu shortcuts (searchable), start with Windows
#   .\publish.ps1 -BuildOnly build into dist\ only
# A file built on this PC carries no "downloaded from the internet" mark, so SmartScreen does not check it.
param([switch]$BuildOnly)
$ErrorActionPreference = "Stop"
$here = $PSScriptRoot
dotnet publish "$here\MSClassicTray.csproj" -c Release -r win-x64 -p:Platform=x64 -o "$here\dist" | Out-Null
if ($BuildOnly) { "Built: $here\dist\MSClassicTray.exe"; return }

$dest = Join-Path $env:LOCALAPPDATA "Programs\MSClassicTray"
$cfg = (Resolve-Path "$here\..\tray").Path
# stop what runs from the install folder (only those), then copy
Get-Process MSClassicTray -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$dest*" } | Stop-Process -Force
Start-Sleep 1
New-Item -ItemType Directory -Force $dest | Out-Null
Copy-Item "$here\dist\*" $dest -Recurse -Force
Set-Content -Path (Join-Path $dest "config-dir.txt") -Value $cfg -Encoding ascii
[Environment]::SetEnvironmentVariable("MSC_TRAY_CONFIG_DIR", $cfg, "User")
$env:MSC_TRAY_CONFIG_DIR = $cfg
$sh = New-Object -ComObject WScript.Shell
$programs = [Environment]::GetFolderPath("Programs")
$run = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run"
foreach ($s in @(@("MSClassic Tray", "msclassic", "msclassic.ico", "MSClassicTray"), @("Personal Tray", "personal", "personal.ico", "PersonalTray"))) {
  $exe = Join-Path $dest "MSClassicTray.exe"
  $l = $sh.CreateShortcut((Join-Path $programs ($s[0] + ".lnk")))
  $l.TargetPath = $exe; $l.Arguments = "--suite " + $s[1]; $l.WorkingDirectory = $dest; $l.IconLocation = (Join-Path $dest ("Assets\" + $s[2])); $l.Description = $s[0] + ": starts and stops the local apps"; $l.Save()
  Set-ItemProperty -Path $run -Name $s[3] -Value ('"' + $exe + '" --suite ' + $s[1])
}
# the old PowerShell tray is replaced: remove its Start with Windows shortcut
$old = Join-Path ([Environment]::GetFolderPath("Startup")) "MSClassic Tray.lnk"
if (Test-Path $old) { Remove-Item $old -Force; "Removed the old tray's startup shortcut." }
"Installed to $dest. Start menu: 'MSClassic Tray' and 'Personal Tray' (type them in Start search). Both start with Windows."
