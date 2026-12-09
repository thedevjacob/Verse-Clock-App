<#
.SYNOPSIS
  Builds the app and installs it on the tablet, over USB or Wi-Fi, then opens it.

.EXAMPLE
  powershell -File tools\update-tablet.ps1                       # the one connected device
  powershell -File tools\update-tablet.ps1 -Device 192.168.1.50:5555
  powershell -File tools\update-tablet.ps1 -SkipBuild            # install the last build
#>
param([string]$Device = '', [switch]$SkipBuild)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
$adb = if (Get-Command adb -ErrorAction SilentlyContinue) { 'adb' } else { Join-Path $sdk 'platform-tools\adb.exe' }
$target = @(); if ($Device) { & $adb connect $Device | Out-Host; $target = @('-s', $Device) }

if (-not $SkipBuild) {
  $env:ANDROID_HOME = $sdk
  Push-Location (Join-Path $root 'android')
  try { & .\gradlew.bat assembleDebug; if ($LASTEXITCODE) { throw 'The build failed.' } } finally { Pop-Location }
}
$apk = Join-Path $root 'android\app\build\outputs\apk\debug\app-debug.apk'
& $adb @target install -r $apk
if ($LASTEXITCODE) { throw 'The install failed. Is the tablet connected? (adb devices)' }
& $adb @target shell am start -n app.verseclock/.MainActivity | Out-Null
Write-Host 'Updated and opened.'
