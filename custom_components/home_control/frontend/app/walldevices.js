/* Wall devices (decision D-79): wall mode is set per device, not per account. This device's id and secret (kept in its local storage, shared by every
   dashboard open on it), what kind of device it is, its settings as the integration keeps them (cleaned the same way here), registration when wall mode
   is first switched on on it, and the list of wall devices the integration sends again whenever it changes. */

var WALL_DEFAULTS = {
  on: false,
  idle: 120,
  screen: "clock",
  weather: "",
  protect: true,
  auto: true,
  max: 80,
  level: 60,
  button: false,
  app: "",
  os: "",
  light: "",
  presence: false,
  off_after: 600,
  dim_night: true,
  calib: null,
};
var WALL_SCREENS = ["clock", "weather", "photos", "photos_clock", "photos_clock_forecast"];
var WALL_STORAGE = "hc_wall_device";

/* This device: its id and secret, the list of wall devices, its own entry in it (null until it is registered), who listens for changes, and whether
   it has told the integration it is here since this page was loaded (wallTouch). */
var WALLDEV = { id: "", secret: "", list: [], me: null, listeners: [], touched: false };

/* What kind of device the user agent says this is, and the name it gets until it is renamed. An iPad that asks for desktop pages says Macintosh and has a
   touch screen. */
function wallKind(ua, touchPoints) {
  ua = String(ua || "");
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) return { kind: "tablet", os_hint: "ios", name: "iPad" };
  if (/iPhone|iPod/.test(ua)) return { kind: "phone", os_hint: "ios", name: "iPhone" };
  if (/Android/.test(ua))
    return /Mobile/.test(ua) ? { kind: "phone", os_hint: "android", name: "Android phone" } : { kind: "tablet", os_hint: "android", name: "Android tablet" };
  return { kind: "browser", os_hint: "other", name: "Browser" };
}

function wallFraction(v) {
  return typeof v === "number" && isFinite(v) && v >= 0 && v <= 1 ? v : null;
}

/* A calibration as kept: the smallest face that counts as close and the range of face centres seen, all fractions of the camera's frame. */
function wallCleanCalib(c) {
  if (!c || typeof c !== "object") return null;
  var out = {},
    ok = ["min", "x0", "x1", "y0", "y1"].every(function (k) {
      out[k] = wallFraction(c[k]);
      return out[k] !== null;
    });
  if (!ok || out.x0 > out.x1 || out.y0 > out.y1) return null;
  out.at = typeof c.at === "string" && c.at.length <= 40 ? c.at : "";
  return out;
}

/* One device's settings with every value checked, as the integration's clean_settings does: a wrong value gets its default, unknown keys are dropped. */
function wallClean(s) {
  var g = s && typeof s === "object" ? s : {},
    out = {};
  Object.keys(WALL_DEFAULTS).forEach(function (k) {
    out[k] = WALL_DEFAULTS[k];
  });
  ["on", "protect", "auto", "button", "presence", "dim_night"].forEach(function (k) {
    if (typeof g[k] === "boolean") out[k] = g[k];
  });
  var choices = { idle: [60, 120, 300, 600], screen: WALL_SCREENS, os: ["", "android", "ios"] };
  Object.keys(choices).forEach(function (k) {
    if (typeof g[k] !== "boolean" && choices[k].indexOf(g[k]) >= 0) out[k] = g[k];
  });
  var ranges = { max: [5, 100], level: [1, 100] };
  Object.keys(ranges).forEach(function (k) {
    if (typeof g[k] === "number" && Math.floor(g[k]) === g[k] && g[k] >= ranges[k][0] && g[k] <= ranges[k][1]) out[k] = g[k];
  });
  /* whole minutes from 1 to 60, kept in seconds */
  if (typeof g.off_after === "number" && g.off_after % 60 === 0 && g.off_after >= 60 && g.off_after <= 3600) out.off_after = g.off_after;
  var patterns = { app: /^mobile_app_[a-z0-9_]{1,64}$/, light: /^sensor\.[a-z0-9_]{1,128}$/, weather: /^weather\.[a-z0-9_]{1,128}$/ };
  Object.keys(patterns).forEach(function (k) {
    if (typeof g[k] === "string" && patterns[k].test(g[k])) out[k] = g[k];
  });
  out.calib = wallCleanCalib(g.calib);
  return out;
}

/* The settings a device starts from: the account's wall choices from before wall mode was per device. Wall mode itself starts off. */
function wallSeed(prefs) {
  var p = prefs || {},
    seed = {};
  if (typeof p.wallIdle === "number") seed.idle = p.wallIdle;
  seed.screen = p.wallMode === "photo" ? "photos_clock" : "clock";
  if (typeof p.wallDim === "boolean") seed.dim_night = p.wallDim;
  var out = wallClean(seed);
  out.on = false;
  return out;
}

function wallReadLocal() {
  try {
    var v = JSON.parse(localStorage.getItem(WALL_STORAGE) || "null");
    return v && typeof v.id === "string" && /^[a-z0-9]{16,40}$/.test(v.id) ? v : null;
  } catch (e) {
    return null;
  }
}

function wallWriteLocal() {
  try {
    localStorage.setItem(WALL_STORAGE, JSON.stringify({ id: WALLDEV.id, secret: WALLDEV.secret }));
  } catch (e) {
    /* a browser that keeps nothing still works this session */
  }
}

function wallNewId() {
  var bytes = new Uint8Array(12),
    out = "";
  crypto.getRandomValues(bytes);
  for (var i = 0; i < bytes.length; i++) out += (bytes[i] < 16 ? "0" : "") + bytes[i].toString(16);
  return out;
}

/* Takes the integration's list, cleans every device's settings and finds this device in it. */
function wallTakeList(r) {
  WALLDEV.list = ((r && r.devices) || []).map(function (d) {
    return Object.assign({}, d, { settings: wallClean(d.settings) });
  });
  WALLDEV.me =
    WALLDEV.list.filter(function (d) {
      return d.id === WALLDEV.id;
    })[0] || null;
  if (WALLDEV.me) wallTouch();
  WALLDEV.listeners.slice().forEach(function (fn) {
    fn();
  });
}

/* Reads this device's id (making one the first time) and listens to the list of wall devices. Does not register the device. */
function wallDevicesBoot() {
  var kept = wallReadLocal();
  if (kept) {
    WALLDEV.id = kept.id;
    WALLDEV.secret = typeof kept.secret === "string" ? kept.secret : "";
  } else {
    WALLDEV.id = wallNewId();
    WALLDEV.secret = "";
    wallWriteLocal();
  }
  return Promise.resolve(window.HA.wall.subscribe(wallTakeList)).catch(function () {
    return window.HA.wall.devices().then(wallTakeList);
  });
}

function wallRegisterCall(prefs) {
  var k = wallKind(navigator.userAgent, navigator.maxTouchPoints || 0);
  WALLDEV.touched = true;
  return window.HA.wall.register(WALLDEV.id, k.name, k.kind, k.os_hint, wallSeed(prefs)).then(function (r) {
    if (r && r.secret) {
      WALLDEV.secret = r.secret;
      wallWriteLocal();
    }
    return WALLDEV.me;
  });
}

/* A registered device registers again once each time the page loads: the integration then counts it as seen now, and gives a device it lists without
   a secret (one restored from a backup) a new one when an administrator is signed in here; for anyone else it only counts as seen. */
function wallTouch() {
  if (WALLDEV.touched) return;
  wallRegisterCall({}).then(null, function () {
    /* only when it was last seen is lost; the next page load tries again */
  });
}

/* Registers this device, once: when wall mode is first switched on on it. `prefs` are the account's old wall choices, used as its first settings. Another
   dashboard on this device may have registered it already: then the secret is in the shared local storage. */
function wallRegister(prefs) {
  if (WALLDEV.me && WALLDEV.secret) return Promise.resolve(WALLDEV.me);
  var shared = wallReadLocal();
  if (WALLDEV.me && shared && shared.id === WALLDEV.id && shared.secret) {
    WALLDEV.secret = shared.secret;
    return Promise.resolve(WALLDEV.me);
  }
  return wallRegisterCall(prefs);
}

/* Saves a device's name or settings ({name, settings}): this device sends its secret, another device's change needs an administrator. The change shows
   at once and comes back from the integration as the list. */
function wallSave(id, patch) {
  var d = WALLDEV.list.filter(function (x) {
    return x.id === id;
  })[0];
  if (d && patch.settings) d.settings = wallClean(Object.assign({}, d.settings, patch.settings));
  if (d && patch.name) d.name = patch.name;
  return window.HA.wall.set(id, patch, id === WALLDEV.id ? WALLDEV.secret : undefined);
}

/* This device's settings: its own when it is registered, else the defaults (wall mode off). */
function wallMine() {
  return WALLDEV.me ? WALLDEV.me.settings : wallClean({});
}

function wallOnChange(fn) {
  WALLDEV.listeners.push(fn);
}
