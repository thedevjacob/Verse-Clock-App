<#
.SYNOPSIS
  Joins the USB-connected Android tablet to a Wi-Fi network. The password is
  typed here, hidden, and goes straight to the tablet; it is not saved.

.EXAMPLE
  powershell -File tools\connect-wifi.ps1 -Ssid "My Network"
  powershell -File tools\connect-wifi.ps1 -Ssid "My Network" -Security wpa3
#>
param(
  [Parameter(Mandatory = $true)][string]$Ssid,
  [ValidateSet('wpa2', 'wpa3', 'open')][string]$Security = 'wpa2'
)
$adb = if (Get-Command adb -ErrorAction SilentlyContinue) { 'adb' } else { Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe' }

if ($Security -eq 'open') {
  & $adb shell cmd wifi connect-network $Ssid open
} else {
  $secure = Read-Host "Password for '$Ssid'" -AsSecureString
  $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
  & $adb shell cmd wifi connect-network $Ssid $Security $plain
  $plain = $null
}
Start-Sleep -Seconds 6
& $adb shell cmd wifi status
