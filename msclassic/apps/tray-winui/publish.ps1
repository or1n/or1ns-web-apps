# Builds the tray as a self-contained Windows app (no .NET install needed) into dist\ and, with -Install, copies it to Program Files.
#   .\publish.ps1                 build only
#   .\publish.ps1 -Install        build and install to %ProgramFiles%\MSClassic Tray (asks for admin), plus Start menu shortcuts for both suites
param([switch]$Install)
$ErrorActionPreference = "Stop"
$here = $PSScriptRoot
dotnet publish "$here\MSClassicTray.csproj" -c Release -r win-x64 -p:Platform=x64 -p:PublishSingleFile=false -o "$here\dist"
if (-not $Install) { "Built: $here\dist\MSClassicTray.exe"; return }
$dest = Join-Path $env:ProgramFiles "MSClassic Tray"
$cfg = (Resolve-Path "$here\..\tray").Path
$script = {
  param($src, $dest, $cfg)
  New-Item -ItemType Directory -Force $dest | Out-Null
  Copy-Item "$src\*" $dest -Recurse -Force
  [Environment]::SetEnvironmentVariable("MSC_TRAY_CONFIG_DIR", $cfg, "Machine")
  $sh = New-Object -ComObject WScript.Shell
  foreach ($s in @(@("MSClassic Tray", "msclassic"), @("Personal Tray", "personal"))) {
    $l = $sh.CreateShortcut((Join-Path ([Environment]::GetFolderPath("CommonPrograms")) ($s[0] + ".lnk")))
    $l.TargetPath = Join-Path $dest "MSClassicTray.exe"; $l.Arguments = "--suite " + $s[1]; $l.WorkingDirectory = $dest; $l.Save()
  }
}
Start-Process powershell -Verb RunAs -Wait -ArgumentList "-NoProfile", "-Command", "& { $script } '$here\dist' '$dest' '$cfg'" 
"Installed to $dest. Start menu: MSClassic Tray, Personal Tray."
