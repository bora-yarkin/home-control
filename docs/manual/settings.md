# Settings

Tap the gear in the header. There's a search box.

| Group | Entry | What it's for |
|---|---|---|
| Look | Appearance | Theme, accent colour, larger display, start page, header size, two columns on a phone, weather sky, time format. Only for you |
| | Wall mode | [Wall devices](#wall-mode): screens when idle, screen protection, brightness and presence, set per device |
| | Colours and shape | Icon colours, corners, size and spacing. For everyone |
| Pages and editing | Editor | Edit the current page |
| | Guided setup | [Build pages step by step](getting-started.md#the-first-run-guided-setup) |
| | Defaults by type | What a tap does for each type of device |
| | Devices | New devices, unused devices, Advanced settings buttons |
| Lights and scenes | Light groups | Home Assistant light groups |
| | Areas | Light positions for live scenes |
| | Effects | Effect catalogues and imports |
| | Siri and HomeKit | What the Home app has: add scenes, *all lights off*, devices and numbers as dimmers, and choose whether a scene's switch stays on while it plays |
| Alerts and notifications | My alerts | Your own lines in Attention |
| | Notifications | Low battery, offline, vacuum trouble and your own alerts, made as automations (`dashboard_n_…`) |
| People and access | Users and access | Full access, view only, ask first or hidden, per room or device |
| Data | Activity | What your devices have been doing |
| | Backup and about | [Backup](backup.md), change log, versions, diagnostics |

Help → User manual opens this manual.

## Language

Settings → Appearance → Language follows Home Assistant or a language you pick for your account. English and Turkish are included. Names you've saved aren't translated.

To add a language, create `frontend/app/lang/<code>.js` that sets `LANGS["<code>"] = {...}` using the keys in `app/strings.js`, and add its name under `languages` in `frontend/version.json`. Missing keys show in English, and a test makes sure listed languages are complete.

## Wall mode

Wall mode turns a tablet or a phone on the wall into a screen worth looking at when nobody is using the dashboard, and keeps an OLED screen from burning in and from dazzling anyone at night. It's set **per device**, not per account: the same account can be signed in on two wall tablets and on your phone, and only the tablets show it.

### The list of devices

Settings → Wall mode lists **This device** first, then the other wall devices with their name, kind (tablet, phone, browser) and when they were last seen (each time the dashboard is opened on them). Each line says its screen, or Off. A device appears in the list once wall mode has been switched on on it, from its own *This device* page; phones and computers where you never switched it on aren't listed.

Tap a device to open its page. Settings is for administrators, so set wall mode up while signed in as one: from the wall device itself, from your phone or from the Home Assistant website. A change made on one device reaches the wall device at once.

A wall device can also change its own settings from the same Home Assistant sign-in that added it, whoever that account is. After you sign out and in again on it, open the dashboard on it once while signed in as an administrator: that ties it to the new sign-in. Nothing secret is kept on the device for this.

### A device's settings

| Setting | What it does |
|---|---|
| Name | The device's name in the list |
| Wall mode | On or off for this device. Off by default. The rows below show while it is on |
| Start after | How long the dashboard has to be idle before the wall screen shows: 1, 2, 5 or 10 minutes |
| Screen | *Clock*: the time, the date and today's weather on black. *Weather*: the weather popup's live sky across the screen with a large clock, the weather now, the next hours and the next days. *Photos*: the gallery's photos, a new one every 30 seconds. *Photos + clock*. *Photos + clock + forecast*: the temperature now and the next four days beside the clock |
| Weather | On the screens that show weather: which weather entity they use. If it's missing or unavailable, the first weather entity that works is used, straight away |
| Screen protection | On by default. Text and icons are grey (greyer at night), photos and the sky are dimmed, the background stays black where nothing is drawn, and the clock and forecast move to another of six places every four minutes, drifting a few pixels each minute in between. Photos slowly zoom while they show, towards another point every 30 seconds, also when only one photo is on. Switch it off only for a screen that can't burn in |
| Brightness | *Maximum*: the brightest the screen ever gets. *Automatic*: follows the room's light. With Automatic off, a slider sets the level. Neither goes above Maximum |
| Brightness button on the wall screen | Off by default. Shows the light popup's brightness button at the bottom right of the wall screen. Tapping it opens the same slider and doesn't close the wall screen. What you set holds until presence changes, night or day comes, the room's light changes clearly, or 30 minutes pass, and never goes above Maximum. The slider closes by itself after 5 seconds without a touch |
| Home Assistant app | Which device in the Home Assistant app this is. Needed to set the screen's real brightness, and on Android to read its light sensor. With *None*, the page only darkens itself |
| Presence | Off by default. Uses the device's front camera to tell whether someone is close, somewhere in the room, or nobody is there. See below |
| Turn off after | With Presence on: how long nobody has to be there before the screen goes black: a slider for any time from 1 to 60 minutes |
| Calibrate, Clear calibration | With Presence on, on the device itself: see below. The page says whether the device is calibrated; Clear calibration shows once it is |
| Dim at night | Dims the screen to 60 % of its level while the sun is down |
| Preview | Shows the wall screen now (on the device itself) |
| Remove this device | Takes another device off the list (administrators) |

The photos come from the shared gallery under the Photos screens, which administrators manage; each photo can be switched on or off for the wall. When no photo is on, the Photos screens show the Clock. The Weather screen shows no sky when the weather sky is switched off in Appearance.

A tap on the wall screen closes it and shows the dashboard. A door call closes it too.

### Brightness

How bright the screen is depends on the room and on who is there:

- **Someone close** (or Presence off, or someone has touched the screen within *Turn off after*): the Automatic level, or the level you set, never above Maximum.
- **Someone in the room but not close**: a dimmer level that still follows the room's light.
- **Nobody** for *Turn off after*: a black screen at the lowest brightness. This also covers the dashboard; a tap or a long press on the black screen only wakes it and doesn't press what's underneath. The screen isn't really turned off, because the camera has to keep watching for someone coming back.

Automatic reads the room's light from the Android app's light sensor; on an iPad or a phone without one, from the camera while Presence is on (a rough reading), otherwise from the sun (day, dusk or night).

### Presence and calibration

Presence runs on the device the whole time wall mode and Presence are both on, so the camera light stays on. The camera's pictures are examined on the device and thrown away straight away: nothing is kept, sent to Home Assistant or shown, and it doesn't recognise who someone is, only whether a face is there, how big and where. While someone is close, the wall screen doesn't come over the dashboard.

Without calibration, a face that fills about an eighth of the camera's width counts as close. To choose the distance yourself, tap **Calibrate** on the device:

1. A big 10-second countdown starts. Go to where the screen should count you as close.
2. A big 10-second timer follows. Walk slowly towards the device, facing it.
3. The screen says *Calibration done*, or that no face was seen, in which case the earlier calibration is kept.

To cover another angle, calibrate again from there: each calibration adds to the angles already covered. Tap the screen to cancel. *Clear calibration* goes back to the default.

Someone with their back to the device is noticed only by moving, and counts as in the room, not close. If the camera can't be used (no permission, no camera, the app doesn't allow it, or the dashboard isn't on screen), the device's page says why under Presence. A camera that stopped (for example while the app was in the background) is tried again every 30 seconds. Brightness then follows the light sensor or the sun, and the screen never goes black for lack of a camera.

### Setting up a wall device

- Use the **Home Assistant app** on the device, and pick it under *Home Assistant app* on the device's page.
- Give the app **one address** for Home Assistant. The dashboard keeps the device's identity per address, so the same device reached at two addresses would be listed twice.
- **Android**: make sure the app's light sensor is turned on in the app's sensor settings, so Automatic can read the room. While wall mode is on, Home Control turns off Android's own automatic brightness and keeps the screen on; it gives both back when you switch wall mode off. Keep the app open on the dashboard: Android keeps the screen on only while the app's page is in front.
- **iPad**: turn off the screen's own automatic turn-off (Auto-Lock: Never), turn on Guided Access, and in the app's kiosk settings keep *Accept kiosk remote commands* on. The app only takes brightness commands while it's open in front, which Guided Access ensures. When you switch wall mode off, remove the device or change its app, Home Control sets the iPad back to its Maximum.
- The first time Presence starts, the app asks for the camera. If it's refused, allow the camera for the Home Assistant app in the device's settings.

## Colours and shape

Settings → Colours and shape changes icon colours by type (or turns them off), and has sliders for corner roundness, row size and spacing, for everyone. Accent colour is personal and lives under Appearance.

## My alerts

Add your own lines to Attention, shown while a condition is true. Nothing is added until you tap the checkmark, and the text can hold current values (*Insert a value*). Widgets can send their own problems to Attention too (see [widgets](widgets.md#readings-values-formats-and-limits)); the Attention widget's settings switch all of those off at once. The level at which a worn part counts as low is under Notifications.

## Users

Only administrators can change the dashboard. Access rules only apply inside this dashboard. They aren't Home Assistant permissions, so a user can still reach things elsewhere in Home Assistant.
