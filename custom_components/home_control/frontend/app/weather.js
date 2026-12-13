/* The weather (decisions D-65, D-66): a weather entity's readings in the units the sky works in (°C, m/s, mm an hour, km), its forecasts while something shows them, and the words and icons of its conditions. Any weather integration: a reading it does not give comes from its condition. Reads only. */

/* What a condition means when the service gives no reading of its own: cloud cover (0 to 1), rain, snow and hail (mm an hour), wind (m/s), fog (0 to 1) and lightning. */
var WXCOND = {
  sunny: { cloud: 0.05 },
  "clear-night": { cloud: 0.05 },
  partlycloudy: { cloud: 0.45 },
  cloudy: { cloud: 0.92 },
  fog: { cloud: 0.6, fog: 1 },
  rainy: { cloud: 0.9, rain: 1.5 },
  pouring: { cloud: 1, rain: 8 },
  "lightning-rainy": { cloud: 1, rain: 6, storm: 1 },
  lightning: { cloud: 0.85, storm: 1 },
  snowy: { cloud: 0.9, snow: 1.2 },
  "snowy-rainy": { cloud: 0.95, rain: 0.8, snow: 0.6 },
  hail: { cloud: 1, rain: 2, hail: 3 },
  windy: { cloud: 0.1, wind: 11 },
  "windy-variant": { cloud: 0.5, wind: 11 },
  exceptional: { cloud: 0.9, wind: 14 },
};

/* Material Design Icons of each condition (the bundled set, `mdi/`). */
var WXICON = {
  sunny: "weather-sunny",
  "clear-night": "weather-night",
  partlycloudy: "weather-partly-cloudy",
  cloudy: "weather-cloudy",
  fog: "weather-fog",
  rainy: "weather-rainy",
  pouring: "weather-pouring",
  "lightning-rainy": "weather-lightning-rainy",
  lightning: "weather-lightning",
  snowy: "weather-snowy",
  "snowy-rainy": "weather-snowy-rainy",
  hail: "weather-hail",
  windy: "weather-windy",
  "windy-variant": "weather-windy-variant",
  exceptional: "weather-cloudy-alert",
};

/* The unit attribute of each reading, and Home Assistant's unit system key that stands in when the entity names none. */
var WXUNITS = {
  temperature_unit: "temperature",
  pressure_unit: "pressure",
  wind_speed_unit: "wind_speed",
  precipitation_unit: "accumulated_precipitation",
  visibility_unit: "length",
};

function wxClamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function wxSmooth(a, b, v) {
  var t = wxClamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/* A reading as a number, or null: services send numbers, a few send numbers as text. */
function wxNum(v) {
  if (typeof v === "number") return isFinite(v) ? v : null;
  if (typeof v === "string" && v.trim() !== "" && isFinite(Number(v))) return Number(v);
  return null;
}

/* The unit of a reading: the entity's own attribute, else the capabilities of its registry entry (where Home Assistant is moving them), else the unit system. */
function wxUnit(id, key) {
  var h = H(),
    a = (h && h.states[id] && h.states[id].attributes) || {},
    e = h && h.entities && h.entities[id],
    caps = (e && e.capabilities) || {},
    us = (h && h.config && h.config.unit_system) || {};
  return String(a[key] || caps[key] || us[WXUNITS[key]] || "");
}

function wxToC(v, u) {
  if (v === null) return null;
  return /F$/.test(u) ? ((v - 32) * 5) / 9 : u === "K" ? v - 273.15 : v;
}

/* m/s from any of Home Assistant's speed units; with no unit, km/h (Home Assistant's own metric default). */
function wxToMs(v, u) {
  if (v === null) return null;
  var k = { "m/s": 1, "km/h": 1 / 3.6, mph: 0.44704, kn: 0.514444, "ft/s": 0.3048 }[u];
  if (u === "Beaufort") return 0.836 * Math.pow(Math.max(0, v), 1.5);
  return v * (k === undefined ? 1 / 3.6 : k);
}

function wxToMm(v, u) {
  if (v === null) return null;
  return v * ({ in: 25.4, cm: 10, mm: 1 }[u] || 1);
}

function wxToKm(v, u) {
  if (v === null) return null;
  return v * ({ mi: 1.609344, m: 0.001, ft: 0.0003048, yd: 0.0009144, km: 1 }[u] || 1);
}

/* The direction a wind comes from, in degrees (0 north, 90 east), from a number or a compass word ("NW", "NNW"). */
var WXPOINTS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];

function wxBearing(v) {
  var n = wxNum(v);
  if (n !== null) return ((n % 360) + 360) % 360;
  if (typeof v !== "string") return null;
  var i = WXPOINTS.indexOf(v.trim().toUpperCase());
  return i < 0 ? null : i * 22.5;
}

/* The precipitation of this hour, in mm, from an hourly forecast: the entry whose hour holds now, else the first if it starts within the hour. */
function wxHourAmount(hourly, unit, now) {
  if (!Array.isArray(hourly) || !hourly.length) return null;
  var pick = null;
  for (var i = 0; i < hourly.length && i < 48; i++) {
    var f = hourly[i],
      t = f && Date.parse(f.datetime);
    if (!isFinite(t)) continue;
    if (t <= now && now < t + 3600000) {
      pick = f;
      break;
    }
    if (!pick && t > now && t - now < 3600000) pick = f;
  }
  return pick ? wxToMm(wxNum(pick.precipitation), unit) : null;
}

/* The weather as the sky draws it: what a weather entity says now, in fixed units, with what it does not say taken from its condition (decision D-66).
   cloud, fog 0 to 1; wind and gust m/s; from the degrees the wind comes from; drift where it blows across the header, which faces north (a wind from the west blows right, +1); rain, snow and hail mm an hour; temp and dew °C. Null when the entity is missing or its condition is unknown. */
function wxModel(id, hourly, now) {
  var h = H(),
    st = h && h.states[id],
    d = st && WXCOND[st.state];
  if (!d) return null;
  var a = st.attributes || {},
    cc = wxNum(a.cloud_coverage),
    temp = wxToC(wxNum(a.temperature), wxUnit(id, "temperature_unit")),
    dew = wxToC(wxNum(a.dew_point), wxUnit(id, "temperature_unit")),
    hum = wxNum(a.humidity),
    vis = wxToKm(wxNum(a.visibility), wxUnit(id, "visibility_unit")),
    wind = wxToMs(wxNum(a.wind_speed), wxUnit(id, "wind_speed_unit")),
    gust = wxToMs(wxNum(a.wind_gust_speed), wxUnit(id, "wind_speed_unit")),
    from = wxBearing(a.wind_bearing),
    m = {
      cond: st.state,
      cloud: cc === null ? d.cloud : wxClamp(cc / 100, 0, 1),
      wind: wind === null ? d.wind || 2 : Math.max(0, wind),
      from: from === null ? 250 : from,
      temp: temp,
      dew: dew,
      hum: hum,
      rain: d.rain || 0,
      snow: d.snow || 0,
      hail: d.hail || 0,
      fog: d.fog || 0,
      storm: !!d.storm,
      since: Date.parse(st.last_changed) || null,
    };
  m.gust = gust === null ? m.wind * 1.4 : Math.max(m.wind, gust);
  m.drift = -Math.sin((m.from * Math.PI) / 180);
  /* this hour's amount, shared out as the condition shares it, when the condition says something falls now */
  var falls = m.rain + m.snow + m.hail;
  if (falls > 0) {
    var mm = wxHourAmount(hourly, wxUnit(id, "precipitation_unit"), now === undefined ? Date.now() : now);
    if (mm !== null && mm > 0) {
      m.rain = (m.rain / falls) * mm;
      m.snow = (m.snow / falls) * mm;
      m.hail = (m.hail / falls) * mm;
    }
  }
  /* fog: the condition, a short visibility, or air at its dew point (mist) */
  if (vis !== null) m.fog = Math.max(m.fog, wxSmooth(5, 0.4, vis));
  if (temp !== null && dew !== null) m.fog = Math.max(m.fog, 0.5 * wxSmooth(2.5, 0.3, temp - dew) * (hum === null ? 1 : wxSmooth(85, 97, hum)));
  return m;
}

/* ---- forecasts ---- */

var WXFC = {};

/* The forecast of an entity (daily, hourly), kept while something wants it: `fn(list, error)` gets it now when known and at every change. Returns the function that stops wanting it; the subscription ends with the last one. */
function wxForecast(id, type, fn) {
  var k = id + "|" + type,
    f = WXFC[k];
  if (!f) {
    f = WXFC[k] = { list: undefined, err: null, fns: [], end: null };
    var tell = function () {
      f.fns.slice().forEach(function (g) {
        g(f.list || null, f.err);
      });
    };
    var p = window.HA && window.HA.forecast ? window.HA.forecast(id, type, function (list) {
      f.list = list;
      f.err = null;
      tell();
    }) : Promise.reject(new Error("no forecast"));
    p.then(
      function (end) {
        if (WXFC[k] === f) f.end = end;
        else if (typeof end === "function") end();
      },
      function (e) {
        f.err = e || new Error("failed");
        tell();
      }
    );
  }
  f.fns.push(fn);
  if (f.list !== undefined || f.err) fn(f.list || null, f.err);
  return function () {
    var i = f.fns.indexOf(fn);
    if (i >= 0) f.fns.splice(i, 1);
    if (f.fns.length || WXFC[k] !== f) return;
    delete WXFC[k];
    if (typeof f.end === "function")
      try {
        f.end();
      } catch (e) {}
  };
}

/* Whether the entity offers a forecast of this kind (Home Assistant's feature flags: daily 1, hourly 2). */
function wxOffers(id, type) {
  var f = Number((A(id) || {}).supported_features) || 0;
  return !!(f & ({ daily: 1, hourly: 2, twice_daily: 4 }[type] || 0));
}

/* ---- words ---- */

function wxWord(cond) {
  var c = typeof HCOND === "object" && HCOND[cond];
  return c ? c[0] : cap(String(cond || "").replace(/[-_]/g, " "));
}

/* The eight compass points, in words of the dashboard's language. */
function wxCompass(deg) {
  return _T(["wx_n", "wx_ne", "wx_e", "wx_se", "wx_s", "wx_sw", "wx_w", "wx_nw"][Math.round((((deg % 360) + 360) % 360) / 45) % 8]);
}

function wxUvWord(uv) {
  return _T(uv < 3 ? "wx_uv_low" : uv < 6 ? "wx_uv_moderate" : uv < 8 ? "wx_uv_high" : uv < 11 ? "wx_uv_very_high" : "wx_uv_extreme");
}

/* An icon of a condition, filled in once its drawing has loaded; a partly cloudy night has the moon. */
function wxIcon(cond, night) {
  var name = cond === "partlycloudy" && night ? "weather-night-partly-cloudy" : WXICON[cond] || "weather-cloudy",
    el = mk("span", "ic wxic", svg("info"));
  if (typeof iconPathQ === "function")
    iconPathQ("mdi:" + name).then(
      function (d) {
        el.innerHTML = "<svg viewBox='0 0 24 24'><path fill='currentColor' stroke='none' d='" + d + "'/></svg>";
      },
      function () {}
    );
  return el;
}
