# Lenovo Tab M8 (4th Gen)

Notes for the Lenovo Tab M8 (4th Gen), model **TB300FU** (Wi-Fi) or **TB300XU** (LTE), Android 13.
Verse Clock runs on it as-is; these are only setup details specific to this tablet.

## Factory reset from the boot menu

This tablet shows a **START** screen instead of a recovery menu at boot.

1. Turn it off, then hold **Volume Up + Power** until **START** appears.
2. Press **Volume Down** for **fastboot mode**.
3. On Windows, `fastboot devices` lists nothing until a driver is installed: in Device Manager,
   update the **Android** device with Google's USB driver (`android_winusb.inf`) and pick
   **Android Bootloader Interface**.
4. Run `fastboot reboot recovery`, then choose **Wipe data/factory reset** with the buttons.

The bootloader is locked, so `fastboot -w` is refused; the recovery menu works. After the
reset, setup may ask for the Google account last used on the tablet (Factory Reset Protection).

## Preinstalled apps that can be removed

Removed with `adb shell pm uninstall -k --user 0 <package>`. See
[Removing preinstalled apps](../dedicated-tablet.md#removing-preinstalled-apps).

| Package | What it is |
|---|---|
| `com.lenovo.tab_m8_gen4` | Lenovo promo app |
| `com.tblenovo.center` | Lenovo Tab Center |
| `com.tblenovo.lenovowhatsnew` | What's New |
| `com.tblenovo.tabpushout` | Lenovo push messages |
| `com.lenovo.rt` | App recommendations |
| `android.autoinstalls.config.Lenovo.tablet` | Installs partner apps after setup |
| `com.lmsa.app.lmsapad` | Lenovo Smart Assistant helper |
| `com.lenovo.ue.device` | Usage data |
| `com.lenovo.tbengine` | UDS engine. **Remove together with `com.lenovo.ue.device`**, or it shows "UDS real time engine has stopped" |
| `com.tblenovo.soundrecorder` | Sound Recorder |
| `com.motorola.demo` | Store demo mode |
| `com.android.fmradio` | FM Radio |
| `com.google.android.youtube`, `…apps.youtube.kids`, `…apps.youtube.music`, `…apps.youtube.music.setupwizard` | YouTube apps |
| `com.google.android.apps.books`, `…play.games`, `…videos` | Play Books, Games, Movies |
| `com.google.android.apps.tachyon`, `…apps.messaging` | Meet, Messages |
| `com.google.android.apps.mediahome.launcher` | Entertainment Space |

Keep `com.tblenovo.launcher` (the Lenovo launcher, used if Verse Clock isn't the Home app) and
`com.lenovo.ota` (system updates).

## Hardware notes

- 8-inch 1280 × 800 screen, 2 GB of memory, 32-bit (`armeabi-v7a`).
- The light sensor reports low values (a few lux in a lit room). Lenovo's Adaptive brightness is
  tuned for it, which is why the app leaves brightness to Android.
- **Battery protection mode** (**Battery ▸ Battery protection mode**) keeps the charge between
  40% and 60% while plugged in, which is easiest on a battery that is never unplugged. Lenovo
  turns it on by itself after the tablet has been plugged in for a long time.
