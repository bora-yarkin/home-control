// SPDX-License-Identifier: GPL-3.0-or-later
// A control for looking at the header's sky (decision D-66): the condition, the height of the sun and every reading the weather model reads (cloud cover, wind and where it
// comes from, this hour's rain or snow, temperature, humidity, dew point), and a sweep from night through day. Opened with ?sky (README.md, "The header sky").
// ?sky=snow@-10&cloud=40&wind=30&from=270&mm=2&temp=-2&hum=90&dew=-3 starts there. It sets the pretend weather and sun of the harness only.
const WEATHER = [
  ["sunny", "Sunny"],
  ["partlycloudy", "Partly cloudy"],
  ["cloudy", "Cloudy"],
  ["rainy", "Rain"],
  ["pouring", "Heavy rain"],
  ["lightning-rainy", "Storm"],
  ["snowy", "Snow"],
  ["snowy-rainy", "Sleet"],
  ["hail", "Hail"],
  ["fog", "Fog"],
  ["windy", "Windy"],
  ["clear-night", "Clear night"],
];

const ALIAS = { storm: "lightning-rainy", rain: "rainy", heavy: "pouring", snow: "snowy", sleet: "snowy-rainy", night: "clear-night", partly: "partlycloudy", wind: "windy" };

/* The readings, each a slider; "auto" leaves the reading out so the condition decides it. */
const READINGS = [
  ["cloud", "Cloud cover", "%", 0, 100, 1, "cloud_coverage"],
  ["wind", "Wind", "km/h", 0, 90, 1, "wind_speed"],
  ["from", "Wind from", "°", 0, 359, 1, "wind_bearing"],
  ["mm", "Rain or snow this hour", "mm", 0, 15, 0.1, null],
  ["temp", "Temperature", "°C", -15, 25, 0.5, "temperature"],
  ["hum", "Humidity", "%", 10, 100, 1, "humidity"],
  ["dew", "Dew point", "°C", -20, 25, 0.5, "dew_point"],
];

export function skyControl(hass, query) {
  const weather = Object.keys(hass.states).find((id) => id.startsWith("weather."));
  if (!weather) return;
  const start = (query.get("sky") || "").split("@");
  start[0] = ALIAS[start[0]] || start[0];
  const state = { cond: WEATHER.some((w) => w[0] === start[0]) ? start[0] : "sunny", elev: Number(start[1]) || 40, sweep: 0, on: {}, v: {} };
  READINGS.forEach(([k, , , lo]) => {
    const q = query.get(k);
    state.on[k] = q !== null && q !== "";
    state.v[k] = state.on[k] ? Number(q) : k === "from" ? 270 : k === "temp" ? 9 : k === "hum" ? 70 : k === "dew" ? 3 : lo;
  });

  const box = document.createElement("div");
  box.style.cssText =
    "position:fixed;left:10px;bottom:10px;z-index:99999;width:250px;max-height:calc(100vh - 20px);overflow:auto;padding:10px;border-radius:10px;background:rgba(10,12,16,.92);color:#e8ebf0;font:12px/1.4 system-ui,sans-serif;border:1px solid #333";
  box.innerHTML =
    "<div style='display:flex;justify-content:space-between;font-weight:600;margin-bottom:6px'><span>Header sky</span><button class='hide' title='Fold'>–</button></div><div class='body'><div class='w' style='display:flex;flex-wrap:wrap;gap:4px'></div>" +
    "<div style='margin:8px 0 2px'>Sun height <b class='v'></b>°</div><input class='e' type='range' min='-30' max='60' step='1' style='width:100%'>" +
    "<div class='r'></div><button class='s' style='margin-top:6px;width:100%'>Sweep night to day</button></div>";
  const body = box.querySelector(".body");
  box.querySelector(".hide").onclick = () => {
    body.style.display = body.style.display === "none" ? "" : "none";
  };
  const buttons = box.querySelector(".w");
  const slider = box.querySelector(".e");
  const label = box.querySelector(".v");
  const sweep = box.querySelector(".s");
  const rows = box.querySelector(".r");
  const inputs = {};

  function apply() {
    const attrs = { temperature_unit: "°C", wind_speed_unit: "km/h", precipitation_unit: "mm", supported_features: 3 };
    READINGS.forEach(([k, , , , , , attr]) => {
      if (attr) attrs[attr] = state.on[k] ? state.v[k] : undefined;
    });
    hass.setState(weather, state.cond, attrs);
    hass.setState("sun.sun", state.elev > 0 ? "above_horizon" : "below_horizon", { elevation: state.elev });
    hass.setHourPrecipitation(state.on.mm ? state.v.mm : null);
    slider.value = state.elev;
    label.textContent = Math.round(state.elev);
    [...buttons.children].forEach((b) => (b.style.outline = b.dataset.c === state.cond ? "2px solid #7aa8ff" : ""));
    READINGS.forEach(([k, , unit]) => {
      inputs[k].range.value = state.v[k];
      inputs[k].range.disabled = !state.on[k];
      inputs[k].check.checked = state.on[k];
      inputs[k].out.textContent = state.on[k] ? state.v[k] + " " + unit : "auto";
    });
  }
  WEATHER.forEach(([cond, name]) => {
    const b = document.createElement("button");
    b.textContent = name;
    b.dataset.c = cond;
    b.onclick = () => {
      state.cond = cond;
      apply();
    };
    buttons.appendChild(b);
  });
  READINGS.forEach(([k, name, , lo, hi, step]) => {
    const row = document.createElement("div");
    row.style.cssText = "margin-top:6px";
    row.innerHTML = `<label style='display:flex;justify-content:space-between;gap:6px'><span><input type='checkbox'> ${name}</span><b></b></label><input type='range' min='${lo}' max='${hi}' step='${step}' style='width:100%'>`;
    const check = row.querySelector("input[type=checkbox]");
    const range = row.querySelector("input[type=range]");
    inputs[k] = { check, range, out: row.querySelector("b") };
    check.onchange = () => {
      state.on[k] = check.checked;
      apply();
    };
    range.oninput = () => {
      state.v[k] = Number(range.value);
      apply();
    };
    rows.appendChild(row);
  });
  slider.oninput = () => {
    clearInterval(state.sweep);
    state.sweep = 0;
    state.elev = Number(slider.value);
    apply();
  };
  sweep.onclick = () => {
    clearInterval(state.sweep);
    state.elev = -30;
    state.sweep = setInterval(() => {
      state.elev += 0.5;
      if (state.elev >= 60) {
        clearInterval(state.sweep);
        state.sweep = 0;
      }
      apply();
    }, 250);
  };
  document.body.appendChild(box);
  apply();
}
