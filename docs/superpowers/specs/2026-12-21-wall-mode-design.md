# Wall mode: screens, screen protection, brightness and presence (design)

Date: 2026-12-21. Owner's request in the chat of that day. Status: approved by the owner on 2026-12-21 ("1: a, 2: a. Go").

## Why

The owner is putting OLED tablets (an Android tablet first, an iPad later) and small phones on the wall as Home Control
screens. Wall mode should show something worth looking at all day (the live weather, photos, a clock), must not burn
into an OLED, must not dazzle anyone at night, should wake when someone walks up and go dark when nobody is there,
and must do all of it on the device itself: no picture and nothing about who is in the room leaves the house.

## What exists today (0.54.0)

- `app/wall.js`: after an idle time (1, 2, 5 or 10 minutes) a full-screen layer shows a clock (time, date, one line
  of weather text: the first `weather.*` entity) or the wall photos (the shared gallery, `STORE.cfg.wallPhotos` and
  `wallOff`, a photo every 30 s at 55 % opacity) with the clock over them. *Dim at night* darkens it while the sun is
  down. The only burn-in protection: the clock block shifts up to 15 px each minute. A tap (or key) closes it.
- The settings are personal (per account): `PREFS.wall`, `wallIdle`, `wallMode` (`clock` or `photo`), `wallDim`,
  saved with `HA.data.set("user", "dashboard_prefs")`.
- The weather popup (`app/weatherpop.js`, D-65, D-68, D-73, D-74) draws the live sky (`app/sky*.js`, D-66) behind
  now, the next 24 hours and the next days. The sky engine draws on a host and was built so that a screensaver could be
  another host (D-66 (5)); several skies run in one loop (`SKYI`).
- The light popup's brightness button with the slider that rises from it is `briControl(o)` (`app/lightpanel.js`);
  the Spotify sync popup reuses it.
- The shared dashboard store is written with `frontend/set_system_data`, so only administrators can change it.

## What the owner asked for (their words where quoted)

1. Screens: **Clock** (today's), **Weather** ("the weather popup ... live weather background, forecast, clock etc. at
   full screen"), **Photos**, **Photos + clock**, **Photos + clock + forecast**.
2. Screen protection on every screen, the clock included: "dimmer elements, objects moving at periods not staying at the
   same place".
3. Brightness: adjustable; automatic from the device's light; "auto brightness and manual maximum. So at night it
   doesn't burn someone's eyes. So if someone is close and the environment is dim, it doesn't use max brightness".
4. An option to show the light popup's brightness button and slider at the bottom right of the wall screen, "still OLED
   safe", "use the exact same slider from my lights popup".
5. Presence from the device's own camera, fully local, with distance: someone far away must not trigger it. Calibration:
   "stand where you want the trigger to happen, walk towards the tablet slowly for 10 secs, same for angles". Before the
   recording, a 10-second countdown to walk to the spot, "with a big timer on screen", and a big timer during the
   recording too.
6. Distance and turning off are separate: "a far away presence doesn't turn off the tablet but dims it according to
   environment brightness. It turns off when there is no presence (adjustable)".
7. Every setting is **per device, not per account**: "a user can use the same account on multiple wall tablets and their
   phone with wall mode off". Settings has a wall-mode menu with the devices as a list; pick a device and change its
   settings, from a phone or the Home Assistant website.
8. Devices: the Home Assistant app on all of them. The Android tablet first; an iPad with the screen's own turn-off
   disabled and Guided Access on; phones as small secondary dashboards.
9. Presence approach: **B** (movement plus a small face finder), chosen by the owner.
10. "For now, implement. We'll test it later": the camera, the light sensor and the brightness commands are built now and
    tried on the real devices afterwards.

## Goals

- The five screens, each with screen protection.
- Brightness that follows the room, never above the device's maximum, with presence deciding between close, in the room
  and nobody.
- Per-device settings, listed and editable from any device by an administrator.
- Presence and distance worked out on the device, calibrated by walking.

## Non-goals

- No new place for the photos: the gallery stays shared (one gallery, each screen shows the photos switched on).
- No change to what a tap does: it closes the wall screen and shows the dashboard (except a tap on the brightness
  button, below).
- No face recognition (who it is): only whether a face is there, how big and where.
- No recording, no snapshots, no events to Home Assistant about presence (see Open for later).
- No use of HA's camera entities or any server-side vision.

## Anti-goals (would be a failure even if it works)

- A picture from the camera stored, sent or shown anywhere.
- Anything bright that stays in the same place for hours.
- A full-brightness screen in a dark room because someone walked past.
- Code fetched from the internet at run time.
- A screen that goes black while someone stands in front of it reading it.

## Approaches considered for presence (owner chose B)

- **A. Movement only**: frame differences; the moving area's size as distance. No dependency. Misses someone standing
  still; calibration only rough.
- **B. Movement plus a small face finder (chosen)**: movement says someone is in the room; a face's size says how close
  they are and its position the angle, which is exactly what the walking calibration records. Adds pico.js (about 200
  lines of JavaScript, MIT, github.com/nenadmarkus/picojs) and its face cascade (`facefinder`, from
  github.com/nenadmarkus/pico, MIT), vendored like `vendor/hls.min.js`. Finds faces turned roughly towards the device;
  a back turned counts as "in the room", not "close".
- **C. MediaPipe face detection** (Apache-2.0): better at angles and in poor light; several megabytes and much more
  processor work on a device that runs all day.

## Design

### 1. Wall devices and where their settings live

- **A device is one installed copy of the dashboard**, not an account. A device makes itself an id (random, kept in
  its own local storage; the app's web view keeps local storage between runs) and a default name from what it can tell
  ("Android tablet", "iPad", "iPhone", "Android phone", "Browser"), which can be renamed.
- **Only wall devices are listed** (builder's call): a device registers itself when wall mode is switched on on it, from
  its own *This device* page. Other phones, laptops and private windows never appear. *This device* is always shown on
  the device itself, registered or not.
- **One address**: local storage is kept per address, so a device that reached Home Assistant at two addresses would
  appear twice. Home Assistant has one address configured (`https://ha.borayarkin.net`, no internal URL, checked
  2026-12-21); the set-up notes say to give a wall device's app that one address.
- **Proof that a request comes from the device itself**: at registration the device gets a secret from the integration
  (kept in its local storage, stored hashed); `wall_set` for a non-administrator needs it. Device ids alone are visible
  to every signed-in user.
- **Store**: a new store in the integration (`wall.py`, `homeassistant.helpers.storage.Store`, as `published.py` does),
  not the shared dashboard store, because a device signed in with an account that is not an administrator must be able
  to add itself. Websocket commands:
  - `home_control/wall_devices` (any signed-in user): the list (id, name, last seen, settings).
  - `home_control/wall_register` (any signed-in user): adds or touches this device (id, default name, kind, screen
    size); never changes another device or any settings beyond creating the defaults.
  - `home_control/wall_set` (any signed-in user for **this** device's settings, sent from the device itself; an
    administrator for any device): replaces one device's settings after validation (every field checked and bounded as
    `cleanCfg` does for the dashboard).
  - `home_control/wall_remove` (administrators): removes a device record.
  - `home_control/wall_subscribe` (any signed-in user): a websocket subscription that sends the list again whenever it
    changes, so a change made on the phone reaches the tablet at once (non-administrators cannot subscribe to custom
    events, so it is a subscription command, not an event).
  Decided here (the builder's call, the owner can change it): a device can change its own settings from itself whoever
  is signed in, as today's personal wall settings can; changing another device needs an administrator.
- **Migration** (builder's call): wall mode becomes per device, so after the update it is off on every device until it
  is switched on on that device (no tablet is registered in Home Assistant today, 2026-12-21). When a device first
  switches it on, its settings start from the signed-in account's old `wallIdle`, `wallMode` and `wallDim`. The four
  account keys (`wall`, `wallIdle`, `wallMode`, `wallDim`) are then removed from `PREFS` and its loader; the loader keeps
  reading the old values only to seed a new device. The release notes say wall mode must be switched on again on each
  wall device.
- **Backups** (D-36): the wall devices and their settings, calibrations included, are part of a Home Control backup and
  restore. A restore keeps each device's id and secret as stored, and a device that is not in the restored list
  registers again; a restore never gives two devices the same id.

### 2. Settings → Wall mode

- The Settings row *Wall mode* opens a page that lists the devices: **This device** first, then the others with their
  name, kind and when they were last seen; each row's sub-line says its screen or Off.
- Choosing a device opens its page (the same page for this device and for another; another device's page says so in its
  title). Rows, using the shared components (`pill`, `seg`, `sliderRow`, `dropRow`, `prefPill`-like switches):
  - **Wall mode** on or off; **Start after** 1, 2, 5, 10 minutes (today's choices).
  - **Screen**: Clock, Weather, Photos, Photos + clock, Photos + clock + forecast.
  - **Weather**: which weather entity (default: the header's weather item's, else the first).
  - **Screen protection**: on by default; see section 4.
  - **Brightness**: *Maximum* (slider, %), *Automatic* (switch), and when Automatic is off the level (slider).
  - **Brightness button on the wall screen** (switch, off by default).
  - **Home Assistant app**: which of Home Assistant's `mobile_app` devices this is (needed to set the real brightness
    and to read an Android light sensor); "None" uses only darkening on the page.
  - **Presence** (switch, off by default): **Turn off after** (5, 10, 15, 30, 60 minutes without anyone), **Calibrate**
    (only on the device itself), **Clear calibration**, and a line saying whether it is calibrated.
  - **Dim at night** (today's switch) stays for devices without Automatic.
  - **Preview** (only on the device itself).
  - **Remove this device** (administrators, other devices).
- The photo gallery stays where it is today (under the Photos screens, administrators).

### 3. The screens

All screens are one full-screen layer (`.wall`, as today) whose content is laid out by the screen chosen. On a phone
they are laid out for a narrow portrait screen as well as landscape.

- **Clock**: time, date, today's line of weather (as today), on black.
- **Weather**: the sky (`skyShow` with a new host key, `"wall"`) across the whole screen; a large clock and the date; now
  (temperature, condition); the next hours and the next days, drawn with the weather popup's own pieces (`wxHours`,
  `wxDays`, the condition words and icons of `weather.js`) so they look the same. The forecast is subscribed to only
  while the screen shows it (`wxForecast`, shared). Snow settles on the screen's cards as in the popup.
- **Photos**: the gallery's photos that are on, one every 30 s with a fade, filling the screen.
- **Photos + clock**: as Photos, with the time and date in a corner.
- **Photos + clock + forecast**: as Photos + clock, with a small strip of the next days (and the current temperature)
  beside the clock.
- No photos switched on: the Photos screens fall back to the Clock screen (as today).

### 4. Screen protection (every screen)

- **Dimmer elements**: text and icons are drawn in grey (no pure white); the large clock is thin and grey; photos are
  shown dimmed (today's 55 % stays the ceiling) and the sky is drawn darker than in the popup.
- **Black where there is nothing**: the background is pure black (OLED pixels off) wherever no photo or sky is drawn.
- **Moving**: the clock, the date, the forecast strip and the brightness button move. The clock and forecast move to
  another spot every few minutes (a different corner or edge band, chosen in turn so every spot is used about as
  often), gliding there slowly; in between, the whole content drifts a few pixels each minute. Photos drift slowly
  (a slow pan and zoom across each photo while it shows). The brightness button stays in the bottom-right corner but
  moves within it by a small amount each few minutes (so the hand finds it, and no pixel is lit for hours).
- **Night**: at night (sun down) everything is dimmer still, on top of the brightness.
- The protection switch exists per device (on by default) for someone who wants a still picture on an LCD.

### 5. Brightness

There are two levers: the **device's real brightness** (set through the Home Assistant app) and **darkening on the
page** (a black layer over the wall screen, which on an OLED really lowers the light and the wear). The wall uses the
real brightness when the device has an app link and the page darkening always, for levels below what the device can go
to and for devices without an app link.

- **The level** is worked out on the device, from:
  - the room's light: Android, the app's light sensor (`sensor.<device>_light`, via Home Assistant; the app sends it at
    best once a minute with *Fast Always*); iPad, phones without a light sensor: the camera's average brightness when
    presence is on (rough: the camera adjusts its own exposure, so this is a coarse dark/dim/bright reading), else the
    sun (day, dusk, night);
  - presence: **close** → the automatic level, never above *Maximum*; **in the room, not close** → a dimmer level,
    still following the room's light (a fixed fraction of the close level, at least visible); **nobody** for *Turn off
    after* → off (black, real brightness at its lowest);
  - *Automatic* off: the level set by the slider, still never above *Maximum*, and still off when nobody is there if
    presence is on.
- **Sending it**: Android: `notify.mobile_app_<device>` with `message: command_screen_brightness_level`, `data.command`
  0 to 255. iPad: the iOS app's `kiosk_set_brightness` (`level` 0 to 100; the app documents that it works only while the
  app is open in front, which Guided Access ensures). A change is sent only when the level changes by more than a step
  and at most once every few seconds; going to off and coming back from off are sent at once. The service is called from
  the device itself through `window.HA` (no backend needed).
- **The brightness button** (when switched on): `briControl` placed at the bottom right of the wall screen. A tap on it
  does not close the wall screen; it opens the same slider as in the light popup; the value set is the device's
  brightness level now (until presence or the room's light next changes it, or for a set time; the builder decides and
  writes down which) and never above *Maximum*.

**While the dashboard is used** (owner, "1: a"): the same level rules apply (close → automatic ≤ Maximum, nobody for
*Turn off after* → black, also over the dashboard); a tap on a black screen wakes it without acting on what is under it.

**The device's own settings** (owner, 2026-12-21, "2: a"): when wall mode is switched on on an Android device with an
app link, Home Control sends `command_auto_screen_brightness` `turn_off` (so Android does not fight the level) and
`command_screen_on` with `command: keep_screen_on` (so Android never turns the screen off by itself); when wall mode is
switched off there, it sends `command_auto_screen_brightness` `turn_on` and `command_screen_on` without `keep_screen_on`
(which resets it, as the app documents). The iPad's screen turn-off is disabled by the owner and Guided Access is on.

"Off" never turns the device's screen off for real: the page has to keep running for the camera to see someone come
back. It is a black screen at the lowest real brightness. On the iPad the owner disables the screen's own turn-off.

### 6. Presence and distance (approach B)

- **Where it runs** (owner, 2026-12-21, "1: a"): on the device, in the dashboard's page, the whole time wall mode and
  presence are both on for this device: while the wall screen shows and while the dashboard is used. While someone is
  close, the *Start after* timer does not bring the wall screen over the dashboard. The device's camera-in-use light is
  therefore on all the time presence is on. The camera is opened with `getUserMedia` (front camera, a small size such as 320×240, a few frames a
  second). Frames are read into a canvas, examined and dropped; nothing is kept beyond the numbers below, nothing is
  sent, nothing is shown.
- **Movement**: the difference between successive small grey frames; enough changed pixels means someone is in the
  room.
- **Faces**: pico.js on the grey frame finds faces (position and size); a few frames are combined so one missed frame
  does not count as gone.
- **States**: *close* (a face at least as big as the calibration's size, inside the calibrated angles), *in the room*
  (movement, or a face that is not close), *nobody* (neither, for *Turn off after*). Going up (nobody → room → close)
  is immediate; going down waits a short while to avoid flicker.
- **Calibration** (on the device itself, from its page): a full-screen layer shows a big countdown of 10 seconds ("Go
  to where it should start"), then a big 10-second timer while the person walks slowly towards the device; the face
  sizes and positions seen are recorded. Repeating it from other angles adds to the covered angles. The calibration
  keeps: the smallest face size that counts as close (the size seen at the starting spot), the horizontal (and vertical)
  range of positions seen, and when it was made. *Clear calibration* removes it. A calibration that saw no face says so
  and keeps the earlier one.
- **Without a calibration**: presence still works with a default size for "close" (a face filling about an eighth of
  the frame's width; the builder sets and writes down the number).
- **Camera not available** (no permission, the app's web view does not allow it, no camera): the device's page says so
  under Presence; brightness works from the light sensor or the sun, and the screen stays on (no "nobody" without a
  camera). Nothing else breaks.

### 7. What happens on a device, in order

Idle for *Start after* → the wall screen shows the chosen screen at the level for the current presence and light → the
level follows presence and light → nobody for *Turn off after* → black → someone comes back → the screen at its level
again → a tap (not on the brightness button) → the dashboard, at the level for the current presence and light, which
keeps following them (owner, "1: a"); while someone is close the wall screen does not come back. With presence off the
dashboard keeps the level for close (Automatic) or the slider's level, and *Start after* works as today. A door call (D-20) closes the wall screen as today.

## Constraints

- Plain JavaScript in `app/*.js`, run in the order of `version.json`'s `files`; the vendored library under
  `frontend/vendor/` with its licence and provenance in `frontend/README.md`, loaded only when presence is on.
- Only `ha-adapter.js` talks to Home Assistant (`window.HA`): the new websocket commands and the service calls go
  through it.
- Shared components only; no new dialogs (the calibration screen is a full-screen layer like the wall screen itself, not
  a popup); no new colours or CSS beyond what the wall screen needs.
- Home Control's standing rules: extras off by default (presence, the brightness button), plain words, Advanced
  buttons rules unaffected.
- Text in English and Turkish (the language pack).

## Acceptance (each with how it is checked)

1. Five screens selectable per device, each drawn as described; Photos screens fall back to Clock without photos.
   Check: node tests of the layout choice; the harness, by eye, at tablet and phone sizes.
2. Screen protection: no text or icon brighter than the set grey; clock and forecast change spot every few minutes and
   visit every spot; nothing lit stays in the same place for longer than the move interval. Check: node tests with a
   fake clock over hours of simulated time; the harness.
3. Brightness level: close → automatic ≤ Maximum; room → lower, following light; nobody for the set time → off; Automatic
   off → the slider's level ≤ Maximum. Check: node tests of the level function over light, presence and settings.
4. Brightness commands: right service and data for Android and iPad; not sent more often than allowed; off and back sent
   at once. Check: node tests with a fake `window.HA`. On a real device: later (owner).
5. Per-device settings: register, list, set own, set another as administrator, refused for another as non-administrator,
   remove; values validated and bounded; a change reaches an open dashboard; included in backup and restore. Check:
   Python tests for the websocket commands and validation; node tests for the settings pages and the migration from the
   account's prefs.
6. Presence states from movement and face data, calibration from recorded faces, the countdown and recording screens.
   Check: node tests that feed recorded numbers (no camera) into the state and calibration functions; the timers by eye
   in the harness. With a real camera: later (owner).
7. Brightness button: `briControl` on the wall screen, bottom right, moving within the corner; a tap on it does not close
   the screen; its value never above Maximum. Check: node test, harness.
8. Nothing from the camera is stored or sent: no network call carries frame data. Check: code review and a node test that
   the presence module calls no `HA` function.

## Left to the builder (decide, write down in the decision record)

- The exact move interval, the spots, the drift amounts and the grey levels.
- The fraction for "in the room" and its minimum; the light-to-level curve; the steps and rate limit for commands.
- What the brightness button's value does over time (until the next presence/light change, or for a time).
- The default "close" face size without calibration; how many frames make a decision; the down-delay.
- The device's default names and how the kind is told.

## Open for later (not in this work)

- Testing camera access inside the Android and iOS Home Assistant apps' web views (owner, on the real devices). If a web
  view refuses the camera, the fallbacks of section 6 apply until that is solved.
- Publishing presence to Home Assistant as a sensor (not asked).
