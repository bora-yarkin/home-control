/* The bridge's devices that are not lights: contact and motion sensors, and whatever Hue adds next. Everything shown comes from the services each device reports (get_resources "controls"),
 so a new kind of device appears without new code: its types are listed by name, with a reading where hpdvValue knows how to say it. */

var HPDV_ICON = { contact: "contact", motion: "motion", camera_motion: "motion", convenience_area_motion: "motion", security_area_motion: "motion", temperature: "thermo", light_level: "bright", button: "switch", relative_rotary: "switch", tamper: "alert" };

/* The devices that are not lights and have no buttons or dial: sensors and what Hue adds next. */
function hpdvSensors(r) {
  var switches = {};
  (r.accessories || []).forEach(function (x) {
    switches[x.id] = true;
  });
  return (r.controls || []).filter(function (x) {
    return !switches[x.id];
  });
}

/* Settings, Devices, Sensors: listed as the switches are. */
function hpSensorsPage(b) {
  hmBox(b);
  hmLoad(b, ["controls", "accessories", "rooms", "zones"], function (box, r) {
    var list = hpdvSensors(r);
    if (!list.length) {
      box.appendChild(hmCallout(_T("nothing_found")));
      return;
    }
    box.appendChild(
      hmGroup(
        list.map(function (x) {
          var room = hpRoomOfDevice(r, x.id);
          return hmRow({
            icon: "motion",
            title: x.name,
            sub: [room ? room.name : "", hpdvLine(x)].filter(Boolean).join(" · "),
            tap: "hue-device:" + x.id,
          });
        })
      )
    );
  });
}

function hpdvFind(r, id) {
  return (r.controls || []).filter(function (d) {
    return d.id === id;
  })[0];
}

/* What the device is mostly for: contact or motion when it has one, else its first service. */
function hpdvMain(d) {
  var order = ["contact", "motion", "camera_motion", "button"];
  for (var i = 0; i < order.length; i++) {
    var s = (d.services || []).filter(function (x) {
      return x.type === order[i];
    })[0];
    if (s) return s;
  }
  return (d.services || [])[0] || null;
}

/* The picture of a device: a switch for what has buttons, else by what it is mostly for. */
function hpdvIcon(d) {
  return d.buttons ? "switch" : HPDV_ICON[(hpdvMain(d) || {}).type] || "info";
}

function hpdvTypeName(type) {
  var key = "dv_t_" + type,
    text = _T(key);
  return text === key ? String(type).replace(/_/g, " ") : text;
}

function hpdvValue(s) {
  var v = s && s.value;
  if (v === null || v === undefined) return "";
  if (s.type === "contact") return _T(v === "contact" ? "dv_closed" : "dv_open");
  if (/motion$/.test(s.type)) return _T(v ? "dv_motion" : "dv_no_motion");
  if (s.type === "tamper") return _T(v === "tampered" ? "dv_tampered" : "dv_not_tampered");
  if (s.type === "temperature") return Math.round(v * 10) / 10 + " °C";
  /* the bridge's light level is 10000 * log10(lux) + 1 */
  if (s.type === "light_level") return Math.round(Math.pow(10, (v - 1) / 10000)) + " lx";
  return String(v).replace(/_/g, " ");
}

function hpdvTime(iso) {
  var t = Date.parse(iso || "");
  return t ? new Date(t).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }) : "";
}

/* "Nov 30, 11:24 - Closed", as under a tile in the Hue app. */
function hpdvLine(d) {
  var s = hpdvMain(d);
  if (d.reachable === false) return _T("dv_unreachable");
  return s ? [hpdvTime(s.changed), hpdvValue(s)].filter(Boolean).join(" - ") : "";
}

/* Switches a sense of a device on or off, shown at once and read again from the bridge if it refuses. */
function hpdvSwitch(s, d, again) {
  s.enabled = !s.enabled;
  hpDo(again, "set_sensor_enabled", { device: d.id, service: s.type, enabled: s.enabled });
  refresh();
}

/* A device's tile among a room's controls: its picture, a switch where it can be switched off, its name and what it last said. */
function hpdvTile(d) {
  var main = hpdvMain(d),
    c = mk("div", "ctile", "<div class='ctop'><span class='ic'></span></div><div><b></b><i></i></div>");
  var look = hpdvIcon(d);
  c.querySelector(".ic").innerHTML = svg(look);
  c.querySelector("b").textContent = d.name;
  c.querySelector("i").textContent = hpdvLine(d);
  c.dataset.acc = d.id;
  c.dataset.name = d.name;
  if (main && typeof main.enabled === "boolean" && isAdmin() && hueplus.has(H(), "set_sensor_enabled"))
    c.querySelector(".ctop").appendChild(
      hpToggle(
        d.name,
        function () {
          return main.enabled;
        },
        function () {
          hpdvSwitch(main, d);
        }
      )
    );
  hpActive(c, function () {
    showPopup("hue-device:" + d.id, true);
  });
  return c;
}

/* The bridge automations that are about a device. */
function hpdvAutomations(r, id) {
  return (r.automations || []).filter(function (a) {
    var c = a.configuration || {};
    return (c.device && c.device.rid === id) || (c.source && c.source.rid === id);
  });
}

function hpDevicePage(b, id) {
  hmBox(b);
  hmLoad(b, ["controls", "rooms", "zones", "automations", "scenes"], function (box, r, again) {
    var d = hpdvFind(r, id);
    if (!d) {
      box.appendChild(hmCallout(_T("nothing_found")));
      return;
    }
    var look = hpdvIcon(d),
      room = hpRoomOfDevice(r, id),
      head = mk("div", "swhead named", "<span class='ic'></span><div class='nm'></div>");
    head.querySelector(".ic").innerHTML = svg(look);
    head.querySelector(".nm").textContent = d.name;
    if (hueplus.has(H(), "set_name"))
      head.appendChild(
        hpRound("edit", _T("app_edit_name_and_type"), function () {
          delete HPRENAME[id];
          showPopup("app-rename:" + id, true);
        })
      );
    box.appendChild(head);
    box.appendChild(
      hmGroup([
        hmRow({
          title: _T("app_room"),
          val: room ? room.name : _T("hm_the_whole_home"),
          tap: room
            ? function () {
                hrwStart(room.type === "zone" ? "zone" : "room", room);
              }
            : null,
        }),
      ])
    );
    if (d.reachable === false) box.appendChild(hmCallout(_T("dv_unreachable")));
    var contact = (d.services || []).some(function (s) {
      return s.type === "contact";
    });
    if (contact) hpctSection(box, r, d);
    box.appendChild(hmLabel(_T("dv_readings")));
    box.appendChild(
      hmGroup(
        (d.services || [])
          .map(function (s) {
            var row = hmRow({ title: hpdvTypeName(s.type), sub: hpdvTime(s.changed), val: hpdvValue(s) || "-" });
            return row;
          })
          .concat(d.battery === null || d.battery === undefined ? [] : [hmRow({ title: _T("dv_battery"), val: d.battery + "%" })])
      )
    );
    var switchable = (d.services || []).filter(function (s) {
      return typeof s.enabled === "boolean";
    });
    if (switchable.length && hueplus.has(H(), "set_sensor_enabled"))
      box.appendChild(
        hmGroup(
          switchable.map(function (s) {
            return hmRow({
              title: hpdvTypeName(s.type) + ": " + _T("hm_enabled").toLowerCase(),
              toggle: {
                get: function () {
                  return s.enabled;
                },
                set: function () {
                  hpdvSwitch(s, d, again);
                },
              },
            });
          })
        )
      );
    /* a contact sensor's own automation is set above; it can be deleted here, and any other is listed */
    var autos = hpdvAutomations(r, id).filter(function (a) {
      return !(contact && a.script === HPCT_SCRIPT);
    });
    if (autos.length) {
      box.appendChild(hmLabel(_T("automations")));
      box.appendChild(
        hmGroup(
          autos.map(function (a) {
            return hmRow({
              title: a.name,
              sub: a.script || "",
              val: a.enabled ? _T("dv_on") : _T("dv_off"),
              tap: "hue-routine:" + a.id,
            });
          })
        )
      );
    }
    var own = contact
      ? hpdvAutomations(r, id).filter(function (a) {
          return a.script === HPCT_SCRIPT;
        })[0]
      : null;
    if (own && isAdmin() && hueplus.has(H(), "delete_automation"))
      box.appendChild(
        hmActions([
          hmButton(_T("hm_delete"), "danger", function () {
            confirmDlg(_T("delete_this_routine_from_the_bridge"), function () {
              delete HPCT[id];
              hpCall("hue_plus", "delete_automation", { automation: own.id, confirm: true }).then(function () {
                return hmReread("automations", own.id).then(popBack);
              }, function () {});
            });
          }),
        ])
      );
  });
}

HP_PAGES["hue-device"] = ["dv_device", "info", hpDevicePage];
HP_PAGES["hue-sensors"] = ["hc_sensors", "motion", hpSensorsPage];
