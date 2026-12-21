/* Wall mode brightness (decision D-79): the level worked out on the device from the room's light and presence, the black layer on the page, and the
   commands that set the device's real brightness through the Home Assistant app. The service is called from the device itself through window.HA.

   The app's commands, as documented at https://companion.home-assistant.io/docs/notifications/notification-commands (checked 2026-12-21):
   - Android: `message: command_screen_brightness_level`, `data.command` 0 to 255 ("Valid values are between 0 and 255");
     `message: command_auto_screen_brightness`, `data.command` `turn_off` or `turn_on`;
     `message: command_screen_on`, optionally `data.command: keep_screen_on` ("to enable Keep screen On"); without it the setting is reset.
   - iOS: `message: kiosk_set_brightness`, `data.level` ("Sets the screen brightness (requires level). Only works while the app is open"; the example is
     `data: {message: "kiosk_set_brightness", data: {level: 20}}`). "level and volume are a percentage from 0 to 100. A value of 1 or less is treated as
     a fraction, so 0.5 is the same as 50." Kiosk commands are "only handled while the Companion app is open and in the foreground" and "only acted on
     when Accept kiosk remote commands is enabled in the kiosk settings (on by default)" (docs/integrations/ios-kiosk-mode). Because 1 would mean 100 %,
     a level of 1 % is sent as 2. */

var WALL_SEND_GAP = 5000;
var WALL_SEND_STEP = { android: 8, ios: 3 };

function wallNumber(v) {
  var n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return isFinite(n) ? n : null;
}

/* The room's light as a level from 0 to 1. The light sensor (lux) is the best reading, then the camera's mean grey (0–255; coarse, the camera adjusts
   its own exposure), then the sun's elevation (night, dusk, day). With no reading at all the level is left to Maximum. */
function wallRoomLevel(src) {
  var g = src || {},
    lux = wallNumber(g.lux),
    luma = wallNumber(g.luma),
    elev = wallNumber(g.elev);
  if (lux !== null) return 0.1 + 0.9 * Math.min(1, Math.log10(Math.max(0, lux) + 1) / 3);
  if (luma !== null) return luma < 40 ? 0.15 : luma < 110 ? 0.45 : 0.85;
  if (elev !== null) return elev < -6 ? 0.15 : elev < 6 ? 0.45 : 0.85;
  return 1;
}

/* The level (0–1) for the device now. Close: the room's light with Automatic on, else the slider's level, dimmed by 0.6 at night with Dim at night on;
   the brightness button's value (`manual`, 1–100 %) instead while it holds. Never above Maximum. In the room but not close: a fraction of that, still
   visible. Nobody: 0, a black screen. */
function wallLevel(settings, presence, room, night, manual) {
  if (presence === "nobody") return 0;
  var max = settings.max / 100,
    close;
  if (typeof manual === "number" && isFinite(manual)) close = manual / 100;
  else {
    close = settings.auto ? (typeof room === "number" && isFinite(room) ? room : 1) : settings.level / 100;
    if (night && settings.dim_night) close *= 0.6;
  }
  close = Math.max(0, Math.min(close, max));
  return presence === "room" ? Math.max(0.06, 0.4 * close) : close;
}

/* The brightness button's value holds from when it was set (`from`: {at, night, room}) until night or day comes, the room's light (wallRoomLevel)
   moves by WALL_MANUAL_ROOM or more, or WALL_MANUAL_MS have passed, whichever is first; wall.js also ends it when presence changes. */
var WALL_MANUAL_MS = 1800000;
var WALL_MANUAL_ROOM = 0.15;

function wallManualHolds(from, now, room, night) {
  return !!from && now - from.at < WALL_MANUAL_MS && from.night === night && Math.abs(room - from.room) < WALL_MANUAL_ROOM;
}

/* The opacity of the black layer over the page. With an app link the device's real brightness does the dimming and the layer only makes the black
   screen; without one the layer does all of it. */
function wallDarkness(level, linked) {
  if (!(level > 0)) return 1;
  if (linked) return 0;
  return 0.85 * (1 - Math.min(1, level));
}

/* The device's app link when it can take commands: the notify service and the system. */
function wallLink(settings) {
  return settings && settings.app && (settings.os === "android" || settings.os === "ios") ? { app: settings.app, os: settings.os } : null;
}

/* The level as the app takes it: 0–255 on Android, 0–100 on iOS (where 1 would be read as 100 %, so it becomes 2). */
function wallAppValue(level, os) {
  var l = Math.max(0, Math.min(1, level));
  if (os === "android") return Math.round(l * 255);
  var v = Math.round(l * 100);
  return v === 1 ? 2 : v;
}

function wallBrightnessCall(link, value) {
  var data =
    link.os === "android"
      ? { message: "command_screen_brightness_level", data: { command: value } }
      : { message: "kiosk_set_brightness", data: { level: value } };
  return window.HA.callService("notify", link.app, data);
}

/* Sends the level to the device's app, not too often: only a change of at least a step, at most once every 5 s; going to black and coming back from
   black are sent at once. `last` is the value last sent (null before the first, after a failure, or after the app link changed). `send` returns the
   service call's promise, or null when nothing was sent. A failed call rejects that promise and is tried again on a later send after the gap. The caller
   sends on a regular tick, so a change held back by the gap goes out on a later one. */
function wallSender(now) {
  var s = { last: null, at: 0, key: "" };
  s.send = function (level, settings) {
    var link = wallLink(settings);
    if (!link) return null;
    var key = link.os + ":" + link.app,
      value = wallAppValue(level, link.os),
      t = now();
    if (key !== s.key) {
      s.key = key;
      s.last = null;
      s.at = 0;
    }
    var due;
    if (s.last === null) due = s.at === 0 || t - s.at >= WALL_SEND_GAP;
    else if ((value === 0) !== (s.last === 0)) due = true;
    else due = Math.abs(value - s.last) >= WALL_SEND_STEP[link.os] && t - s.at >= WALL_SEND_GAP;
    if (!due) return null;
    s.last = value;
    s.at = t;
    return Promise.resolve(wallBrightnessCall(link, value)).then(null, function (e) {
      if (s.key === key && s.last === value) s.last = null;
      throw e;
    });
  };
  return s;
}

/* The device's own settings while wall mode is on: on Android, its automatic brightness off, so it does not fight the level, and Keep screen on, so it
   never turns the screen off by itself; both back when wall mode is switched off (or the device removed, or its app link cleared or changed). iOS has
   nothing to restore, so its screen is set to the device's Maximum then: wall mode may have left it at its lowest. Returns the calls' promise, or
   null. */
function wallDeviceSetup(settings, on) {
  var link = wallLink(settings);
  if (!link) return null;
  if (link.os === "ios") return on ? null : wallBrightnessCall(link, wallAppValue(settings.max / 100, "ios"));
  var notify = function (data) {
    return window.HA.callService("notify", link.app, data);
  };
  return Promise.all([
    notify({ message: "command_auto_screen_brightness", data: { command: on ? "turn_off" : "turn_on" } }),
    notify(on ? { message: "command_screen_on", data: { command: "keep_screen_on" } } : { message: "command_screen_on" }),
  ]);
}

/* The readings wallRoomLevel takes: the chosen light sensor's lux, the camera's mean grey while presence is on and the camera works, and the sun's
   elevation. A reading that is missing or not a number is left out. */
function wallLight(settings) {
  var out = {},
    st = settings.light ? S(settings.light) : undefined,
    lux = st ? wallNumber(st.state) : null,
    cam = typeof PRESENCE !== "undefined" ? PRESENCE : null,
    luma = settings.presence && cam && cam.available ? wallNumber(cam.luma) : null,
    elev = wallNumber(A("sun.sun").elevation);
  if (lux !== null) out.lux = lux;
  if (luma !== null) out.luma = luma;
  if (elev !== null) out.elev = elev;
  return out;
}
