/* Air conditioners and fans: dial, sliders, modes, fan block. */

/* A temperature the unit reports, or null: an air conditioner that cannot read the room (one driven by infrared) reports null, which is not a temperature to print. */
function acNum(v) {
  return typeof v === "number" && isFinite(v) ? v : null;
}

/* The room temperature of an air conditioner: the one it reports, else a temperature reading chosen for it on its set-up page (an air conditioner driven by infrared cannot read the room, so its owner links a sensor that can). A reading in the other unit is converted; one that is off, unavailable or not a number is not used. Null when there is none. */
function acRoomTemp(id) {
  var own = acNum(A(id).current_temperature);
  if (own !== null) return own;
  var items = itemsFor(id);
  for (var i = 0; i < items.length; i++) {
    var links = items[i].links || [];
    for (var j = 0; j < links.length; j++) {
      var e = links[j],
        a = A(e),
        unit = a.unit_of_measurement || "";
      if (!/^sensor\./.test(e) || !svOk(e) || !(a.device_class === "temperature" || /^°[CF]$/.test(unit))) continue;
      var v = acNum(parseFloat(V_(e)));
      if (v === null) continue;
      if (unit === "°F" && TEMPU() === "°C") v = ((v - 32) * 5) / 9;
      else if (unit === "°C" && TEMPU() === "°F") v = (v * 9) / 5 + 32;
      return Math.round(v * 10) / 10;
    }
  }
  return null;
}

function acSlider(id, name) {
  var a0 = A(id);
  return sliderRow({
    icon: "ac",
    name: name,
    min: a0.min_temp || 16,
    max: a0.max_temp || 32,
    step: a0.target_temp_step || 1,
    get: function () {
      return A(id).temperature;
    },
    fmt: function (v) {
      return v + TEMPU();
    },
    commit: function (v) {
      call("climate", "set_temperature", { entity_id: id, temperature: v });
    },
    inert: function () {
      return V_(id) === "off" || V_(id) === "unavailable";
    },
    sub: function () {
      var a = A(id),
        set = acNum(a.temperature),
        room = acRoomTemp(id);
      return (
        (set !== null ? set : "—") +
        TEMPU() +
        " " +
        _T("set_2") +
        (room !== null ? " · " + room + TEMPU() + " " + _T("room").toLocaleLowerCase(globalThis.HC_LANG) : "")
      );
    },
  });
}

function acDial(id) {
  var a0 = A(id),
    min = a0.min_temp || 16,
    max = a0.max_temp || 32,
    step = a0.target_temp_step || 1,
    CX = 110,
    CY = 110,
    R = 82,
    START = 150,
    SPAN = 240;
  var c = mk("div", "dial pane");
  c.innerHTML =
    "<svg viewBox='0 0 220 200' role='slider' aria-label='" +
    _T("target_temperature") +
    "'><path class='dtr'/><path class='dv'/><circle class='dk' r='11'/><text class='dt' x='110' y='122' text-anchor='middle'></text><text class='ds' x='110' y='146' text-anchor='middle'></text></svg>";
  var sv = c.querySelector("svg"),
    tr = c.querySelector(".dtr"),
    dv = c.querySelector(".dv"),
    dk = c.querySelector(".dk"),
    dt = c.querySelector(".dt"),
    ds = c.querySelector(".ds"),
    drag = false,
    hold = 0,
    val = null;
  function pt(d) {
    var r = (Math.PI * d) / 180;
    return [CX + R * Math.cos(r), CY + R * Math.sin(r)];
  }
  function arc(a, b2) {
    var p = pt(a),
      q = pt(b2);
    return (
      "M" +
      p[0].toFixed(1) +
      " " +
      p[1].toFixed(1) +
      "A" +
      R +
      " " +
      R +
      " 0 " +
      (b2 - a > 180 ? 1 : 0) +
      " 1 " +
      q[0].toFixed(1) +
      " " +
      q[1].toFixed(1)
    );
  }
  tr.setAttribute("d", arc(START, START + SPAN));
  function paint(v) {
    var f = (v - min) / (max - min);
    f = Math.max(0, Math.min(1, f));
    var ang = START + SPAN * f,
      p = pt(ang);
    dv.setAttribute("d", f <= 0.001 ? "" : arc(START, Math.max(START + 0.5, ang)));
    dk.setAttribute("cx", p[0].toFixed(1));
    dk.setAttribute("cy", p[1].toFixed(1));
    dt.textContent = v + "°";
    sv.setAttribute("aria-valuenow", v);
  }
  function fromEvent(e) {
    var r = sv.getBoundingClientRect(),
      x = ((e.clientX - r.left) / r.width) * 220 - CX,
      y = ((e.clientY - r.top) / r.height) * 200 - CY,
      ang = (Math.atan2(y, x) * 180) / Math.PI;
    ang = ((ang % 360) + 360) % 360;
    var rel = (ang - START + 360) % 360;
    if (rel > SPAN) rel = rel - SPAN < (360 - SPAN) / 2 ? SPAN : 0;
    var v = min + (rel / SPAN) * (max - min);
    v = Math.round((v - min) / step) * step + min;
    return Math.max(min, Math.min(max, Number(v.toFixed(2))));
  }
  sv.addEventListener("pointerdown", function (e) {
    drag = true;
    capturePointer(sv, e);
    val = fromEvent(e);
    paint(val);
  });
  sv.addEventListener("pointermove", function (e) {
    if (!drag) return;
    val = fromEvent(e);
    paint(val);
  });
  function end() {
    if (!drag) return;
    drag = false;
    hold = Date.now() + 700;
    call("climate", "set_temperature", { entity_id: id, temperature: val });
  }
  sv.addEventListener("pointerup", end);
  sv.addEventListener("pointercancel", function () {
    drag = false;
  });
  sv.setAttribute("tabindex", "0");
  sv.addEventListener("keydown", function (e) {
    if (
      e.key !== "ArrowUp" &&
      e.key !== "ArrowDown" &&
      e.key !== "ArrowRight" &&
      e.key !== "ArrowLeft"
    )
      return;
    if (V_(id) === "off" || V_(id) === "unavailable") return;
    e.preventDefault();
    var cur = A(id).temperature;
    if (typeof cur !== "number") cur = min;
    var n = Math.max(
      min,
      Math.min(max, cur + (e.key === "ArrowUp" || e.key === "ArrowRight" ? step : -step))
    );
    paint(n);
    hold = Date.now() + 700;
    call("climate", "set_temperature", { entity_id: id, temperature: n });
  });
  c.refresh = function () {
    var a = A(id);
    var off = V_(id) === "off" || V_(id) === "unavailable";
    c.classList.toggle("inert", off);
    sv.setAttribute("tabindex", off ? "-1" : "0");
    if (!drag && Date.now() > hold) paint(typeof a.temperature === "number" ? a.temperature : min);
    ds.textContent =
      (acRoomTemp(id) !== null ? _T("c_room_2", { x: acRoomTemp(id) }) : "") +
      optionFmt(id, "hvac_mode", function (v) {
        return cap(String(v).replace(/_/g, " "));
      })(V_(id));
  };
  reg(c.refresh);
  return c;
}

/* Modes are listed in the order Home Assistant gives them. A choice is shown with the name the person gave it on the item's settings page (names, app/customize.js), else, for the fixed Home Assistant mode id "fan_only", as "Fan", else as its own id in words. */
var AC_WORDS = { fan_only: _T("fan") };

/* A choice in words, before anyone has given it a name. */
function acWordPlain(v) {
  return AC_WORDS[String(v).toLowerCase()] || cap(String(v).replace(/_/g, " "));
}

/* The text of the choices of one list of an entity, for a dropdown. */
function acWordsOf(id, list) {
  return optionFmt(id, list, acWordPlain);
}

/* TARGET_TEMPERATURE_RANGE (2) while the unit keeps two targets (heat/cool): one slider for each. */
function climateRanged(id) {
  var a = A(id);
  return !!((a.supported_features || 0) & 2) && typeof a.target_temp_low === "number" && typeof a.target_temp_high === "number" && typeof a.temperature !== "number";
}

function climateRange(id) {
  var box = mk("div");
  [["target_temp_low", "heat_to", "heat"], ["target_temp_high", "cool_to", "ac"]].forEach(function (x) {
    var a0 = A(id);
    box.appendChild(
      sliderRow({
        icon: x[2],
        name: _T(x[1]),
        min: a0.min_temp || 16,
        max: a0.max_temp || 32,
        step: a0.target_temp_step || 1,
        get: function () {
          return A(id)[x[0]];
        },
        fmt: function (v) {
          return v + TEMPU();
        },
        commit: function (v) {
          var data = { entity_id: id, target_temp_low: A(id).target_temp_low, target_temp_high: A(id).target_temp_high };
          data[x[0]] = v;
          call("climate", "set_temperature", data);
        },
      })
    );
  });
  return box;
}

/* The mode an air conditioner that is off was last used in: its last state in Home Assistant's history that is one of its modes and not off. Asked for the last day
   first, then for as long as the history is kept. The unit's own entities are no help: some forget the mode when they are switched off. */
function acLastMode(id) {
  var modes = (A(id).hvac_modes || []).filter(function (m) {
    return m !== "off";
  });
  function look(days) {
    var now = Date.now();
    return window.HA.history({
      start_time: new Date(now - days * 864e5).toISOString(),
      end_time: new Date(now).toISOString(),
      entity_ids: [id],
      minimal_response: true,
      no_attributes: true,
      significant_changes_only: false,
    }).then(function (h) {
      var used = ((h && h[id]) || []).filter(function (x) {
        return modes.indexOf(x.s) >= 0;
      });
      return used.length ? used[used.length - 1].s : null;
    });
  }
  return look(1).then(function (m) {
    return m || look(365);
  });
}

/* Switches an air conditioner on or off. One that has no on and off commands is switched by its mode: off, or the mode it was last used in; when that
   is not known its popup opens, to choose one. */
function acPower(id, on) {
  function mode(m) {
    call("climate", "set_hvac_mode", { entity_id: id, hvac_mode: m });
  }
  function choose() {
    showPopup("dev:" + id, true);
  }
  if (V_(id) === "unavailable") toast(_T("is_unavailable", { x: entName(id) }));
  else if (domBits(id, on ? 256 : 128)) call("climate", on ? "turn_on" : "turn_off", { entity_id: id });
  else if (!on) mode("off");
  else
    acLastMode(id).then(function (m) {
      if (m) mode(m);
      else choose();
    }, choose);
}

/* The target control the unit has now: two sliders, or the dial or slider of one target. */
function climateTarget(id, name, dial) {
  var box = mk("div"),
    was = null;
  function draw() {
    var ranged = climateRanged(id);
    if (ranged === was) return;
    was = ranged;
    box.innerHTML = "";
    box.appendChild(ranged ? climateRange(id) : dial ? acDial(id) : acSlider(id, name));
  }
  draw();
  reg(draw);
  return box;
}

function acSelects(b, id) {
  var g = mk("div", "grid3");
  g.appendChild(
    selectTile(
      _T("mode"),
      function () {
        return A(id).hvac_modes || [];
      },
      function () {
        return V_(id);
      },
      function (v) {
        call("climate", "set_hvac_mode", { entity_id: id, hvac_mode: v });
      },
      null,
      acWordsOf(id, "hvac_mode")
    )
  );
  /* only what the unit reports */
  [
    ["fan_modes", "fan_mode", "set_fan_mode", "fan"],
    ["swing_modes", "swing_mode", "set_swing_mode", "swing"],
    ["swing_horizontal_modes", "swing_horizontal_mode", "set_swing_horizontal_mode", "swing_horizontal"],
    ["preset_modes", "preset_mode", "set_preset_mode", "preset"],
  ].forEach(function (x) {
    if (!(A(id)[x[0]] || []).length) return;
    g.appendChild(
      selectTile(
        _T(x[3]),
        function () {
          return A(id)[x[0]] || [];
        },
        function () {
          return A(id)[x[1]];
        },
        function (v) {
          var data = { entity_id: id };
          data[x[1]] = v;
          call("climate", x[2], data);
        },
        null,
        acWordsOf(id, x[1])
      )
    );
  });
  b.appendChild(g);
  /* TARGET_HUMIDITY (4) */
  if ((A(id).supported_features || 0) & 4)
    domControls(b, [{ t: "slider", label: _T("target_humidity"), icon: "drop", min: A(id).min_humidity || 0, max: A(id).max_humidity || 100, step: 1, unit: "%", get: function () { return A(id).humidity; }, set: function (v) { call("climate", "set_humidity", { entity_id: id, humidity: v }); } }], id);
}

/* A purifier is a fan with the preset modes of its device; its speed can only be set in the manual mode (Favorite or Manual). */
function isPurifier(id) {
  return (A(id).preset_modes || []).some(function (m) {
    return /^(favorite|manual)$/i.test(m);
  });
}

function isManualMode(id) {
  return /^(favorite|manual)$/i.test(A(id).preset_mode || "");
}

function modeWordPlain(v) {
  return /^favorite$/i.test(v) ? _T("manual") : cap(v);
}


function fanBlock(b, id, name) {
  var box = mk("div"),
    fixed = isPurifier(id);
  b.appendChild(box);
  /* Outside manual mode the purifier sets its own speed: the row only shows it, as a button that switches the purifier. */
  function speedRow() {
    if (fixed && !isManualMode(id))
      return pill("fan", name || _T("standing_fan"), {
        on: function () {
          return isOn(id);
        },
        val: function () {
          return isOn(id) ? (A(id).percentage || 0) + "%" : _T("off");
        },
        tap: function () {
          toggleEnt(id);
        },
      });
    var sp = fanSpeed(id);
    return sliderRow({
      icon: "fan",
      name: name || _T("standing_fan"),
      min: sp.min,
      max: sp.max,
      step: sp.step,
      get: sp.get,
      fmt: sp.fmtOn,
      on: function () {
        return isOn(id);
      },
      live: sp.live,
      commit: sp.commit,
      onTap: function () {
        toggleEnt(id);
      },
    });
  }
  reg(function () {
    var k = fixed && !isManualMode(id) ? "button" : "slider";
    if (box._k === k) return;
    box._k = k;
    box.innerHTML = "";
    var row = speedRow();
    box.appendChild(row);
    /* The refresh that is running now does not reach a row made during it. */
    row.refresh();
  });
  var g = mk("div", "grid2");
  if ((A(id).supported_features || 0) & 2)
    g.appendChild(
      selectTile(
        _T("oscillation"),
        function () {
          return ["off", "on"];
        },
        function () {
          var o = A(id).oscillating;
          return o === undefined || o === null ? undefined : o ? "on" : "off";
        },
        function (v) {
          call("fan", "oscillate", { entity_id: id, oscillating: v === "on" });
        },
        "swap",
        function (v) {
          return v === "on" ? _T("on_cap") : _T("off");
        }
      )
    );
  /* DIRECTION (4) */
  if ((A(id).supported_features || 0) & 4)
    g.appendChild(
      selectTile(
        _T("direction"),
        function () {
          return ["forward", "reverse"];
        },
        function () {
          return A(id).current_direction;
        },
        function (v) {
          call("fan", "set_direction", { entity_id: id, direction: v });
        },
        "swap",
        function (v) {
          return _T("direction_" + v);
        }
      )
    );
  if ((A(id).preset_modes || []).length)
    g.appendChild(
      selectTile(
        _T("mode"),
        function () {
          return A(id).preset_modes || [];
        },
        function () {
          return A(id).preset_mode;
        },
        function (v) {
          call("fan", "set_preset_mode", { entity_id: id, preset_mode: v });
        },
        "tune",
        optionFmt(id, "preset_mode", modeWordPlain)
      )
    );
  if (g.children.length) b.appendChild(g);
}
