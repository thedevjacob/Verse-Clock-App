# Updating the tablet without a cable

Once the tablet and your computer are on the same Wi-Fi network you can install
new versions of the app wirelessly, with the same `adb` the USB route uses.

## Put the tablet on Wi-Fi

If you cannot type the password on the tablet, this joins a network from your
computer. It asks for the password in your own terminal (hidden) and does not
store it. Connect the tablet by USB first:

```powershell
powershell -File tools\connect-wifi.ps1 -Ssid "Your Network"
```

Use `-Security wpa3` for a WPA3-only network.

## Pair once (Android 11 or newer)

1. On the tablet: **Settings ▸ Developer options ▸ Wireless debugging**: turn it on.
2. Tap **Pair device with pairing code**. It shows an address, a port and a six-digit code.
3. On your computer: `adb pair <address>:<port>` and enter the code.

The pairing is remembered. Afterwards, with both devices on the Wi-Fi, `adb devices`
lists the tablet by itself (the "Wireless debugging" screen shows its current
address, and `adb connect <address>:<port>` joins it if it does not appear).

An older tablet can use a fixed port instead: with USB connected, run
`adb tcpip 5555`, unplug, then `adb connect <tablet address>:5555`. This
resets when the tablet restarts.

## Update

```powershell
powershell -File tools\update-tablet.ps1
powershell -File tools\update-tablet.ps1 -Device 192.168.1.50:5555   # when more than one device is listed
```

This builds the app, installs it over the old one (settings are kept) and opens it.

## Away from home

`adb` only works while both devices share a network. To update a tablet on
another network, put both on a private network such as Tailscale and use the
tablet's address there. The app itself still never connects to the internet.
