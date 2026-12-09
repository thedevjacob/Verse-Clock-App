# Running it on a dedicated tablet (optional)

Everything here is optional. It turns a tablet into a clock that is always on and comes back by
itself after a restart. Each step can be done in Android's Settings, or over USB with `adb`
(USB debugging on, see the [README](../README.md#install)).

| Step | In Settings | With adb |
|---|---|---|
| Open the clock after a restart and on Home | **Apps ▸ Default apps ▸ Home app ▸ Verse Clock** | `adb shell cmd package set-home-activity app.verseclock/.MainActivity` |
| No lock screen | **Security ▸ Screen lock ▸ None** | `adb shell locksettings set-disabled true` (only when there is no PIN) |
| Screen stays on while charging, even outside the app | **Developer options ▸ Stay awake** | `adb shell settings put global stay_on_while_plugged_in 7` |
| Brightness follows the room | **Display ▸ Adaptive brightness** | `adb shell settings put system screen_brightness_mode 1` |

Notes:

- **Leaving the clock:** with Verse Clock as the Home app, swipe down from the top edge and tap
  the gear to reach Android's Settings. Pick the previous launcher as the Home app to undo it.
- **Brightness:** the app doesn't set brightness itself. Adaptive brightness learns from the
  slider, so nudge it up in a bright room or down in the dark and it remembers.
- **Keep it plugged in.** The screen stays on, which uses battery.
- **Battery care:** a battery held at 100% for months ages faster. If the tablet has a charge
  limit (often under **Battery**, named "battery protection" or "charge limit"), turn it on so
  it holds around 60–80% while plugged in.
- **Pop-ups:** **Do Not Disturb** stops notifications from appearing over the clock.
- **Time:** Android sets its clock from the network. With no Wi-Fi it can drift slowly, so
  connect now and then or check **System ▸ Date & time** every few months.
- **App pinning** (**Security ▸ App pinning**) is another way to keep the clock in front.

## Removing preinstalled apps

Tablets come with apps a clock doesn't need. Removing them for the tablet's user frees memory
and stops update and recommendation pop-ups:

```bash
adb shell pm list packages -3                    # apps that came preinstalled or were added
adb shell pm uninstall -k --user 0 <package>     # remove one for this user
adb shell cmd package install-existing <package> # bring it back
```

This doesn't touch the system image: a factory reset restores everything. Leave Android's core
parts, the launcher, Google Play services, Settings, the keyboard and WebView in place. After
removing apps, restart the tablet and watch for "… has stopped" messages: some apps depend on
others, and the fix is to remove the dependent app too or restore the one it needs.

Device-specific notes:

- [Lenovo Tab M8 (4th Gen)](devices/lenovo-tab-m8.md)
