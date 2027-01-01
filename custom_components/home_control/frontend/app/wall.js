/* Wall mode (decision D-79): the gallery of the wall screen's photos, the Settings pages of the wall devices, and wall mode's life on this device. */

/* The photos the wall screen shows: the gallery's photos that are switched on. */
function wallActive() {
  var c = STORE.cfg || {},
    off = c.wallOff || [];
  return (c.wallPhotos || []).filter(function (u, i) {
    return off.indexOf(i) < 0;
  });
}

/* The gallery of the wall screen's photos: each photo is a tile with a check that says whether it is used; a photo can be kept in the gallery without being used. New photos are
   uploaded from this device (or added by address) and are used at once. */
function wallPhotosPage(b) {
  var box = mk("div");
  b.appendChild(box);
  function photos() {
    return ((STORE.cfg && STORE.cfg.wallPhotos) || []).slice();
  }
  function off() {
    return ((STORE.cfg && STORE.cfg.wallOff) || []).slice();
  }
  function setAll(list, offList) {
    STORE.cfg = cleanCfg(Object.assign({}, STORE.cfg, { wallPhotos: list, wallOff: offList }));
    storeChanged();
    redrawBox(box, draw);
  }
  function toggle(i) {
    var o = off(),
      at = o.indexOf(i);
    if (at >= 0) o.splice(at, 1);
    else o.push(i);
    setAll(photos(), o);
  }
  function remove(i) {
    var list = photos(),
      o = off()
        .filter(function (x) {
          return x !== i;
        })
        .map(function (x) {
          return x > i ? x - 1 : x;
        });
    list.splice(i, 1);
    setAll(list, o);
  }
  function add(u) {
    if (photos().length >= 16) {
      toast(_T("up_to_16_photos"));
      return;
    }
    setAll(photos().concat([u]), off());
  }
  function tile(u, i) {
    var used = off().indexOf(i) < 0,
      t = mk("div", "wg-t pane" + (used ? " on" : " off")),
      img = mk("img"),
      ck = mk("span", "wg-ck", svg("check")),
      x = mk("div", "rnd pane sm wg-x", svg("trash"));
    img.alt = "";
    img.draggable = false;
    img.src = u;
    t.setAttribute("role", "checkbox");
    t.setAttribute("aria-checked", used ? "true" : "false");
    t.setAttribute("aria-label", _T("photo_n", { x: (i + 1) }));
    t.tabIndex = 0;
    t.appendChild(img);
    t.appendChild(ck);
    x.setAttribute("role", "button");
    x.setAttribute("aria-label", _T("remove_this_photo"));
    x.tabIndex = 0;
    x.addEventListener("click", function (e) {
      e.stopPropagation();
      confirmDlg(_T("remove_this_photo"), function () {
        remove(i);
      }, _T("wg_remove"));
    });
    t.appendChild(x);
    t.addEventListener("click", function () {
      toggle(i);
    });
    t.addEventListener("keydown", function (e) {
      if (e.target === t && (e.key === " " || e.key === "Enter")) {
        e.preventDefault();
        toggle(i);
      }
    });
    return t;
  }
  function draw() {
    var hint = mk("div", "hint");
    hint.textContent = _T("photos_shown_by_wall_mode_when_it_is");
    box.appendChild(hint);
    box.appendChild(
      pill("plus", _T("upload_a_photo"), {
        sub: function () {
          return photos().length + " / 16";
        },
        tap: function () {
          pickTextFile({ accept: "image/*", maxBytes: 30 * 1024 * 1024, asFile: true }, function (f) {
            toast(_T("processing"));
            resizeImage(
              f,
              function (u) {
                if (!u) {
                  toast(_T("that_picture_couldn_t_be_used"));
                  return;
                }
                add(u);
              },
              1280,
              150000
            );
          });
        },
      })
    );
    var n = photos().length;
    if (n) {
      box.appendChild(sep(_T("gallery") + " · " + cntS(wallActive().length, _T("in_use_one"), _T("in_use_many")), "media"));
      var grid = mk("div", "wg");
      photos().forEach(function (u, i) {
        grid.appendChild(tile(u, i));
      });
      box.appendChild(grid);
      box.appendChild(hintRow(_T("tap_a_photo_to_use_it_or_not")));
    } else {
      box.appendChild(hintRow(_T("no_photos_yet")));
    }
    box.appendChild(sep(_T("or_add_an_address"), "edit"));
    /* One address at a time, checked when it is entered: only an https address or a /local/ file is a picture the wall may show. */
    box.appendChild(
      textRow(
        "edit",
        "https://… or /local/photo.jpg",
        "",
        function (v) {
          if (!v) return;
          var c = cleanCfg({ wallPhotos: [v] });
          if (!c.wallPhotos.length) {
            toast(_T("use_an_https_or_local_address"));
            return;
          }
          add(c.wallPhotos[0]);
        },
        300
      )
    );
  }
  redrawBox(box, draw);
}

/* ---- Settings → Wall mode (decision D-79): the wall devices, and a page for each ---- */

/* The screens' names, as the Screen row lists them. */
function wallScreenName(k) {
  return (
    {
      clock: _T("clock"),
      weather: _T("weather"),
      photos: _T("photos_2"),
      photos_clock: _T("wall_scr_photos_clock"),
      photos_clock_forecast: _T("wall_scr_photos_clock_forecast"),
    }[k] || k
  );
}

/* A device's line: its screen while wall mode is on, else Off. */
function wallStateText(s) {
  return s && s.on ? wallScreenName(s.screen) : _T("off");
}

function wallKindText(kind) {
  return { tablet: _T("wall_kind_tablet"), phone: _T("wall_kind_phone") }[kind] || _T("wall_kind_browser");
}

function wallDevice(id) {
  return (
    WALLDEV.list.filter(function (d) {
      return d.id === id;
    })[0] || null
  );
}

/* The open wall pages, drawn again when the list of wall devices changes (a change made on another device, or the integration's answer to one made here). */
var WALL_PAGES = [];

function wallPageOpen(box, draw) {
  WALL_PAGES = WALL_PAGES.filter(function (p) {
    return p.box.isConnected && p.box !== box;
  });
  WALL_PAGES.push({ box: box, draw: draw });
  redrawBox(box, draw);
}

function wallPagesRedraw() {
  WALL_PAGES = WALL_PAGES.filter(function (p) {
    return p.box.isConnected;
  });
  WALL_PAGES.forEach(function (p) {
    /* a name being typed is not taken away */
    var f = document.activeElement;
    if (f && p.box.contains(f) && f.tagName === "INPUT") return;
    redrawBox(p.box, p.draw);
  });
}

/* Saves a device's name or settings; a refusal or a lost connection says so. The page is drawn again with the change at once. */
function wallSet(id, patch) {
  var p = wallSave(id, patch);
  wallPagesRedraw();
  return Promise.resolve(p).then(null, function () {
    toast(_T("wall_save_failed"));
  });
}

/* The device list: This device first and always (registered or not), then, for an administrator, every other wall device with its kind and when it was
   last seen. Each line says the device's screen, or Off. */
function wallSettings(b) {
  var box = mk("div");
  b.appendChild(box);
  function row(id, name, icon, sub) {
    return pill(icon, name, {
      sub: sub,
      tap: function () {
        showPopup("stg-walldev:" + id, true);
      },
    });
  }
  function draw() {
    box.appendChild(
      row(WALLDEV.id, _T("wall_this_device"), "tv", function () {
        return wallStateText(wallMine());
      })
    );
    var others = ISADMIN
      ? WALLDEV.list.filter(function (d) {
          return d.id !== WALLDEV.id;
        })
      : [];
    if (!others.length) return;
    box.appendChild(sep(_T("wall_other_devices"), "tv"));
    others.forEach(function (d) {
      box.appendChild(
        row(d.id, d.name, d.kind === "phone" ? "phone" : "tv", function () {
          var seen = d.last_seen ? ago2(d.last_seen) : "";
          return [wallStateText(d.settings), wallKindText(d.kind), seen ? _T("wall_seen", { x: seen }) : ""]
            .filter(Boolean)
            .join(" · ");
        })
      );
    });
  }
  wallPageOpen(box, draw);
}

/* Home Assistant's name for a device as its mobile app's notify service has it (mobile_app_<name>): lower case, accents and apostrophes dropped ("Robin’s iPad" is robins_ipad), anything else an underscore. */
function wallSlug(name) {
  return String(name || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i")
    .replace(/['’‘ʼ`´]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/* The Home Assistant app's notify services (one for each phone or tablet with the app). */
function wallApps() {
  var h = H(),
    n = (h && h.services && h.services.notify) || {};
  return Object.keys(n)
    .filter(function (k) {
      return /^mobile_app_[a-z0-9_]{1,64}$/.test(k);
    })
    .sort();
}

/* The device in Home Assistant's device registry that a notify service is for: one with an entity of the mobile app whose name gives the service's. */
function wallAppDevice(app) {
  var h = H() || {},
    ents = h.entities || {},
    devs = h.devices || {},
    slug = String(app || "").replace(/^mobile_app_/, ""),
    found = null;
  Object.keys(ents).some(function (eid) {
    var e = ents[eid],
      d = e && e.platform === "mobile_app" && e.device_id ? devs[e.device_id] : null;
    if (d && wallSlug(d.name) === slug) found = d;
    return !!found;
  });
  return found;
}

/* What choosing an app sets: the notify service, the system (iOS for an Apple device, else Android) and the device's light sensor, if it has one. */
function wallAppChoice(app) {
  if (!app) return { app: "", os: "", light: "" };
  var d = wallAppDevice(app),
    ents = (H() || {}).entities || {},
    light = d
      ? Object.keys(ents)
          .filter(function (eid) {
            return ents[eid].device_id === d.id && eid.indexOf("sensor.") === 0 && A(eid).device_class === "illuminance";
          })
          .sort()[0] || ""
      : "";
  return { app: app, os: d && /^apple/i.test(d.manufacturer || "") ? "ios" : "android", light: light };
}

/* The app of a device as its dropdown names it. */
function wallAppName(app) {
  var d = wallAppDevice(app);
  return d ? d.name_by_user || d.name : String(app).replace(/^mobile_app_/, "");
}

/* The apps, the ones that fit the device first: an iPad's for an iPad, an iPhone's for an iPhone, one that is not Apple's for Android; among those, the one named after who is signed in here. */
function wallAppsFor(d) {
  var user = wallSlug(String((((H() || {}).user || {}).name || "").split(" ")[0]));
  function score(app) {
    var dev = wallAppDevice(app) || {},
      what = (dev.model || "") + " " + (dev.name || ""),
      apple = dev.manufacturer === "Apple",
      fits = !d ? false : d.os_hint === "ios" ? (d.kind === "tablet" ? /iPad/i : /iPhone/i).test(what) : d.os_hint === "android" && !!dev.name && !apple;
    return (fits ? 2 : 0) + (user && app.indexOf("mobile_app_" + user) === 0 ? 1 : 0);
  }
  return wallApps().sort(function (a, b) {
    return score(b) - score(a) || (a < b ? -1 : 1);
  });
}

/* Whether this page may use a camera at all: browsers give one only to secure pages (https). */
function wallCameraAllowed() {
  var m = navigator.mediaDevices;
  return !!m && typeof m.getUserMedia === "function";
}

/* Whether a binary sensor says that someone is there: by its class, or by its id when it has none. The Home Assistant app gives its Camera motion no class until it has seen something for the first time. */
function wallIsPresence(id) {
  var c = A(id).device_class;
  return id.indexOf("binary_sensor.") === 0 && (c ? ["motion", "occupancy", "presence"].indexOf(c) >= 0 : /(^|[._])(motion|occupancy|presence)(_|$)/.test(id));
}

/* Home Assistant's sensors that say someone is there. The device's own (its app reports what its camera sees move) comes first, those of other phones and tablets last. */
function wallSensors(s, d) {
  var h = H() || {},
    own = wallOwnSensor(s, d);
  function rank(id) {
    var e = (h.entities || {})[id];
    return id === own ? 0 : e && e.platform === "mobile_app" ? 2 : 1;
  }
  return Object.keys(h.states || {})
    .filter(function (id) {
      var e = (h.entities || {})[id];
      return wallIsPresence(id) && !(e && e.hidden);
    })
    .sort(function (a, b) {
      return rank(a) - rank(b) || entName(a).localeCompare(entName(b));
    });
}

/* The motion sensor of the device's own Home Assistant app; "" when it gives none (it is off in the app until it is switched on there). */
function wallOwnSensor(s, d) {
  var h = H() || {},
    dev = wallAppDevice(s.app || (d && d.kind !== "browser" ? wallAppsFor(d)[0] : ""));
  return (
    (dev &&
      Object.keys(h.entities || {}).filter(function (id) {
        return h.entities[id].device_id === dev.id && !!S(id) && wallIsPresence(id);
      })[0]) ||
    ""
  );
}

/* A wall device's page: the same for this device and another one (another one's page has its name as its title, no Calibrate and no Preview, and, for an administrator, Remove). While wall mode is
   on it has what it shows, when, the brightness, and the rest folded away; a row that would do nothing on the device is not there (decisions D-79 and D-83). */
function wallDevicePage(b, id) {
  var box = mk("div"),
    mine = id === WALLDEV.id;
  b.appendChild(box);
  function cur() {
    var d = wallDevice(id);
    return d ? d.settings : wallClean({});
  }
  function set(patch) {
    return wallSet(id, { settings: patch });
  }
  function toggle(icon, name, key, sub) {
    return pill(icon, name, {
      on: function () {
        return !!cur()[key];
      },
      sub: function () {
        return sub;
      },
      tap: function () {
        var p = {};
        p[key] = !cur()[key];
        set(p);
      },
    });
  }
  function switchOn() {
    var s = cur();
    if (s.on || !mine || wallDevice(id)) return set({ on: !s.on });
    /* this device is registered when wall mode is first switched on on it, its settings starting from the account's old wall choices */
    return wallRegister(WALL_OLDPREFS)
      .then(function () {
        return wallSet(WALLDEV.id, { settings: { on: true } });
      })
      .then(null, function () {
        toast(_T("wall_save_failed"));
      });
  }
  function photoRows(s) {
    if (s.screen.indexOf("photos") !== 0) return;
    /* the gallery is shared by every device: under the photo screens, for administrators */
    if (ISADMIN) {
      box.appendChild(sep(_T("screensaver_photos"), "media"));
      var gallery = mk("div");
      box.appendChild(gallery);
      wallPhotosPage(gallery);
    }
    if (!wallActive().length) box.appendChild(hintRow(_T("no_photos_are_set_up_yet_so_the_cloc")));
  }
  function weatherRow() {
    box.appendChild(
      optRow(
        _T("weather"),
        [""].concat(
          Object.keys((H() || {}).states || {})
            .filter(function (k) {
              return k.indexOf("weather.") === 0;
            })
            .sort()
        ),
        function () {
          return cur().weather;
        },
        function (v) {
          set({ weather: v });
        },
        "bright",
        function (v) {
          return v ? entName(v) : _T("default");
        }
      )
    );
  }
  function showsRows(s, d) {
    box.appendChild(sep(_T("wall_sec_shows"), "tv"));
    box.appendChild(
      dropRow(
        _T("wall_screen"),
        WALL_SCREENS,
        function () {
          return cur().screen;
        },
        function (v) {
          set({ screen: v });
        },
        "tv",
        wallScreenName
      )
    );
    /* the photo screens without the forecast show no weather */
    if (s.screen === "clock" || s.screen === "weather" || s.screen === "photos_clock_forecast") weatherRow();
    photoRows(s);
    /* another device's page cannot see whether its dashboard is inside Home Assistant; it nearly always is */
    if (mine && !wallHost() && !s.full) return;
    box.appendChild(toggle("expand", _T("wall_full"), "full", _T("wall_full_sub")));
    if (s.full && d && d.os_hint === "ios") box.appendChild(hintRow(_T("wall_full_ios")));
  }
  function whenRows(s, d) {
    box.appendChild(sep(_T("wall_sec_when"), "clock"));
    segField(
      box,
      _T("wall_start_after"),
      [
        ["60", _T("1_min")],
        ["120", _T("2_min")],
        ["300", _T("5_min")],
        ["600", _T("10_min")],
      ],
      String(s.idle),
      function (v) {
        set({ idle: +v });
      }
    );
    if (d && d.os_hint === "ios") box.appendChild(hintRow(_T("wall_ios_lock")));
    /* nobody there: never, a sensor of Home Assistant, or this device's camera */
    var camera = !mine || wallCameraAllowed(),
      sensors = wallSensors(s, d);
    box.appendChild(
      optRow(
        _T("wall_who"),
        [""].concat(s.sensor && sensors.indexOf(s.sensor) < 0 ? [s.sensor] : [], sensors, camera || (s.presence && !s.sensor) ? ["camera"] : []),
        function () {
          return !cur().presence ? "" : cur().sensor || "camera";
        },
        function (v) {
          set(!v ? { presence: false } : v === "camera" ? { presence: true, sensor: "" } : { presence: true, sensor: v });
        },
        "person",
        function (v) {
          return !v ? _T("wall_who_never") : v === "camera" ? _T("wall_who_camera") : entName(v);
        }
      )
    );
    var byCamera = s.presence && !s.sensor;
    if (mine && !camera && (byCamera || !s.presence)) box.appendChild(hintRow(_T("wall_camera_https")));
    else if (byCamera && mine && !PRESENCE.available && presenceReasonText(PRESENCE.reason)) box.appendChild(hintRow(presenceReasonText(PRESENCE.reason)));
    if (!s.sensor && d && d.kind !== "browser" && !wallOwnSensor(s, d)) box.appendChild(hintRow(_T("wall_app_motion")));
    if (s.sensor && ["on", "off"].indexOf((S(s.sensor) || {}).state) < 0) box.appendChild(hintRow(_T("wall_sensor_gone")));
    if (!s.presence) return;
    /* whole minutes from 1 to 60 on the slider, kept in seconds */
    box.appendChild(
      sliderRow({
        icon: "clock",
        name: _T("wall_off_after"),
        min: 1,
        max: 60,
        step: 1,
        get: function () {
          return cur().off_after / 60;
        },
        fmt: function (v) {
          return _T("minutes_short", { n: v });
        },
        commit: function (v) {
          set({ off_after: Math.round(v) * 60 });
        },
      })
    );
    if (byCamera && camera) calibrationRows(s);
  }
  function calibrationRows(s) {
    if (mine)
      box.appendChild(
        pill("target", _T("wall_calibrate"), {
          sub: function () {
            return _T("wall_calibrate_sub");
          },
          tap: function () {
            presenceCalibrate(cur(), function (calib) {
              /* a calibration that saw no face is null: the earlier one is kept */
              if (calib) set({ calib: calib });
            });
          },
        })
      );
    if (s.calib)
      box.appendChild(
        pill("close", _T("wall_clear_calibration"), {
          tap: function () {
            set({ calib: null });
          },
        })
      );
    var at = s.calib && s.calib.at ? new Date(s.calib.at) : null;
    box.appendChild(
      hintRow(
        s.calib
          ? at && !isNaN(at)
            ? _T("wall_calibrated_on", { x: at.toLocaleDateString(LOC(), { day: "numeric", month: "long", year: "numeric" }) })
            : _T("wall_calibrated")
          : _T("wall_not_calibrated")
      )
    );
  }
  function percentRow(name, min, get, commit) {
    return sliderRow({
      icon: "bright",
      name: name,
      min: min,
      max: 100,
      step: 1,
      get: get,
      fmt: function (v) {
        return v + "%";
      },
      commit: commit,
    });
  }
  function brightnessRows(s, d) {
    box.appendChild(sep(_T("brightness"), "bright"));
    segField(
      box,
      _T(s.auto ? "wall_auto_sub" : "wall_fixed_sub"),
      [
        ["auto", _T("wall_auto_short")],
        ["fixed", _T("wall_fixed_short")],
      ],
      s.auto ? "auto" : "fixed",
      function (v) {
        set({ auto: v === "auto" });
      }
    );
    if (s.auto)
      box.appendChild(
        percentRow(
          _T("wall_max"),
          5,
          function () {
            return cur().max;
          },
          function (v) {
            set({ max: Math.round(v) });
          }
        )
      );
    else
      box.appendChild(
        percentRow(
          _T("brightness"),
          1,
          function () {
            return Math.min(cur().level, cur().max);
          },
          function (v) {
            /* Maximum is the automatic brightness's: it must not hold a fixed one down */
            set({ level: Math.round(v), max: Math.max(cur().max, Math.round(v)) });
          }
        )
      );
    box.appendChild(toggle("moon", _T("dim_at_night"), "dim_night", _T("wall_night_sub")));
    realRows(s, d);
  }
  /* The device's real brightness, which only the Home Assistant app on it can set. A computer has no such app. */
  function realRows(s, d) {
    var apps = wallAppsFor(d);
    if (!s.app && (!apps.length || !d || d.kind === "browser")) return;
    box.appendChild(
      pill("phone", _T("wall_real"), {
        on: function () {
          return !!cur().app;
        },
        sub: function () {
          return _T(cur().app ? "wall_real_on" : "wall_real_off");
        },
        tap: function () {
          set(wallAppChoice(cur().app ? "" : apps[0]));
        },
      })
    );
    if (!s.app) return;
    box.appendChild(
      optRow(
        _T("wall_app"),
        apps.indexOf(s.app) < 0 ? [s.app].concat(apps) : apps,
        function () {
          return cur().app;
        },
        function (v) {
          set(wallAppChoice(v));
        },
        "phone",
        wallAppName
      )
    );
    if (s.os === "ios") box.appendChild(hintRow(_T("wall_ios_kiosk")));
  }
  function moreRows(d) {
    var rows = [toggle("eye", _T("wall_protect"), "protect", _T("wall_protect_sub")), toggle("bright", _T("wall_button"), "button", _T("wall_button_sub"))];
    if (d)
      rows.push(
        textRow(
          "edit",
          _T("device_name"),
          d.name,
          function (v) {
            if (v && v !== d.name) wallSet(id, { name: v });
          },
          40
        )
      );
    return rows;
  }
  function removeRow() {
    return pill("trash", _T("wall_remove_device"), {
      tap: function () {
        confirmDlg(
          _T("wall_remove_device_q"),
          function () {
            Promise.resolve(window.HA.wall.remove(id)).then(
              function () {
                backStep();
              },
              function () {
                toast(_T("wall_save_failed"));
              }
            );
          },
          _T("wg_remove")
        );
      },
    });
  }
  function draw() {
    var d = wallDevice(id),
      s = cur();
    /* another device's page is an administrator's; one removed meanwhile has nothing to show */
    if (!mine && (!ISADMIN || !d)) {
      box.appendChild(hintRow(_T("wall_device_gone")));
      return;
    }
    box.appendChild(
      pill("tv", _T("wall_mode"), {
        on: function () {
          return !!cur().on;
        },
        sub: function () {
          return _T("wall_mode_sub");
        },
        tap: switchOn,
      })
    );
    if (s.on) {
      if (mine)
        box.appendChild(
          pill("play", _T("preview_wall_mode"), {
            tap: function () {
              closeSheet();
              setTimeout(wallShow, 200);
            },
          })
        );
      showsRows(s, d);
      whenRows(s, d);
      brightnessRows(s, d);
    }
    if (!d || (!s.on && mine)) return;
    var rows = s.on ? moreRows(d) : [];
    if (!mine && ISADMIN) rows.push(removeRow());
    foldBlock(box, "wall:" + id, _T("more"), rows.length, function (body) {
      rows.forEach(function (r) {
        body.appendChild(r);
      });
    });
  }
  wallPageOpen(box, draw);
}

POPUP_DEFS["stg-walldev"] = function (id) {
  var d = id === WALLDEV.id ? null : wallDevice(id);
  return {
    title: id === WALLDEV.id ? _T("wall_this_device") : d ? d.name : _T("wall_mode"),
    icon: "tv",
    build: function (b) {
      wallDevicePage(b, id);
    },
  };
};

/* ---- Wall mode's life on this device (decision D-79) ----
   Everything follows this device's settings (wallMine) and starts again when they change: after Start after without a touch the wall screen shows; the
   brightness loop works out the level every 2 s from the room's light, presence and the night, sends it to the Home Assistant app and darkens the page;
   at level 0 (nobody there) a black layer covers the wall screen and the dashboard alike, and a tap on it only wakes it. */

/* el: the wall screen while it shows, screen its drawing (wallBuild), shown what it was drawn for. dark: the layer that darkens the page, black at level 0.
   level: the level now (0–1). manual: the brightness button's value (1–100 %), held until presence next changes or wallManualHolds says it no longer
   holds; manualFrom: when it was set, and the night and the room's light then. inputAt: the last touch, key or wake.
   swallowTill: until when, at the latest, what follows a wake (the rest of the tap) is swallowed; pressing: the press that woke it has not lifted
   yet. setup: the settings the device's own setup was sent for.
   presenceAt: when presence was last started. */
var WALL = {
  el: null,
  screen: null,
  shown: "",
  tick: 0,
  idle: 0,
  loop: 0,
  dark: null,
  black: false,
  level: 1,
  manual: null,
  manualFrom: null,
  inputAt: 0,
  swallowTill: 0,
  pressing: false,
  sender: null,
  setup: null,
  presence: false,
  presenceAt: 0,
  bri: null,
  booted: false,
};

/* While presence is on and the camera is not available for a reason that may pass (it ended, the page was in the background, opening it or loading
   the face finder failed), presence is started again this often. A refused, missing or unsupported camera is not asked again. */
var WALL_PRESENCE_RETRY_MS = 30000;
var WALL_PRESENCE_RETRY = ["ended", "paused", "failed", "load"];

/* What follows a touch that woke the black screen is swallowed, so it does not act on what is under it: the press however long it is held (up to
   WALL_WAKE_HOLD_MS, in case its lift never arrives), then until its click, which comes at once (at most WALL_WAKE_MS); after a key or a door call,
   WALL_WAKE_MS. */
var WALL_WAKE_MS = 700;
var WALL_WAKE_HOLD_MS = 10000;

function isNight() {
  var s = S("sun.sun");
  if (s) return s.state === "below_horizon";
  var hr = new Date().getHours();
  return hr >= 22 || hr < 6;
}

/* Starts or stops everything for this device's settings now: the device's own setup, presence, the brightness loop, the Start after timer and the wall
   screen drawn again when what it shows has changed. */
function wallApply() {
  if (!WALL.booted) return;
  var s = wallMine();
  wallSetup(s);
  wallFullNow();
  if (!s.on) {
    wallStop();
    return;
  }
  if (!WALL.sender)
    WALL.sender = wallSender(function () {
      return Date.now();
    });
  /* the camera is opened only when no sensor was chosen in its place */
  if (s.presence && !s.sensor) {
    WALL.presence = true;
    WALL.presenceAt = Date.now();
    presenceStart(s, wallPresenceChanged);
  } else if (WALL.presence) {
    WALL.presence = false;
    presenceStop();
  }
  if (!WALL.loop) WALL.loop = setInterval(wallLoop, 2000);
  wallLoop();
  if (WALL.el) wallTick();
  else wallIdleArm();
}

/* Android's own settings while wall mode is on (automatic brightness off, keep the screen on) and back when it is switched off or the app link changes.
   A setup that failed is sent again at the next change of the settings. */
function wallSetup(s) {
  var want = s.on && wallLink(s) ? s : null,
    had = WALL.setup,
    key = function (x) {
      return x ? x.os + ":" + x.app : "";
    };
  WALL.setup = want;
  if (key(want) === key(had)) return;
  var off = had ? wallDeviceSetup(had, false) : null,
    on = want ? wallDeviceSetup(want, true) : null;
  /* the app turns its own settings back when the device is next set up; nothing to do on the page about a teardown that did not arrive */
  if (off) off.then(null, function () {});
  if (on)
    on.then(null, function () {
      if (WALL.setup === want) WALL.setup = null;
    });
}

/* Wall mode switched off: presence, the timers, the wall screen and the darkening all end. */
function wallStop() {
  clearInterval(WALL.loop);
  clearTimeout(WALL.idle);
  WALL.loop = WALL.idle = 0;
  if (WALL.presence) presenceStop();
  WALL.presence = false;
  wallClose();
  if (WALL.dark) WALL.dark.remove();
  WALL.dark = null;
  WALL.black = false;
  WALL.manual = null;
  WALL.sender = null;
  WALL.level = 1;
}

/* Presence for the level: close when presence is off or the camera is not available (never black without a working camera), and close too while
   someone has touched the screen within Turn off after, whatever the camera sees (nobody, or the room when it cannot find their face). */
function wallPresenceNow(s) {
  if (!s.presence) return "close";
  if (Date.now() - WALL.inputAt < s.off_after * 1000) return "close";
  if (s.sensor) return wallSensorPresence(s);
  return PRESENCE.available ? PRESENCE.state : "close";
}

/* What a motion or presence sensor of Home Assistant says: someone is there while it is on and for Turn off after since it went off, then nobody. One that is gone or says nothing never
   turns the screen black. How close someone is it cannot tell, so the wall screen does not wait for them to leave, as it does with the camera. */
function wallSensorPresence(s) {
  var st = S(s.sensor),
    since = st && st.state === "off" ? Date.parse(st.last_changed) : NaN;
  return isFinite(since) && Date.now() - since >= s.off_after * 1000 ? "nobody" : "close";
}

/* Presence changed: the brightness button's value no longer holds, the level follows, and the wall screen may come now that nobody is close. */
function wallPresenceChanged() {
  WALL.manual = null;
  wallLoop();
  if (!WALL.el) wallIdleArm();
}

/* The level now: worked out, the page darkened by it (black at 0) and sent to the app. The brightness button's value ends here once it no longer
   holds. */
function wallLoop() {
  var s = wallMine();
  if (!s.on || !WALL.sender) return;
  var room = wallRoomLevel(wallLight(s)),
    night = !!isNight();
  if (WALL.manual !== null && !wallManualHolds(WALL.manualFrom, Date.now(), room, night)) WALL.manual = null;
  if (WALL.presence && !PRESENCE.available && WALL_PRESENCE_RETRY.indexOf(PRESENCE.reason) >= 0 && Date.now() - WALL.presenceAt >= WALL_PRESENCE_RETRY_MS) {
    WALL.presenceAt = Date.now();
    presenceStart(s, wallPresenceChanged);
  }
  var level = wallLevel(s, wallPresenceNow(s), room, night, WALL.manual === null ? undefined : WALL.manual);
  WALL.level = level;
  wallShade(s);
  var sent = WALL.sender.send(level, s);
  /* the sender forgets a value that failed and sends it again on a later tick */
  if (sent) sent.then(null, function () {});
  if (!WALL.el && !WALL.idle) wallIdleArm();
}

/* Full screen as this device has it set, the bar at the top in the colour of what is shown: the dashboard's, or black with the wall screen and a black page. */
function wallFullNow() {
  var s = wallMine();
  wallFull(s.on && s.full, WALL.el || WALL.black ? "#000000" : getComputedStyle(document.body).getPropertyValue("--f-bg").trim() || "#000000");
}

/* The dark layer for the level now: over the wall screen only, never over the dashboard someone is using; black, with nobody there, covers both. */
function wallShade(s) {
  if (!s.on || !WALL.sender) return;
  var black = WALL.level === 0;
  wallDarken(black ? 1 : WALL.el ? wallDarkness(WALL.level, !!wallLink(s)) : 0, black);
  wallFullNow();
}

function wallDarken(opacity, black) {
  var d = WALL.dark;
  if (!d) {
    d = WALL.dark = mk("div", "walldark");
    d.setAttribute("aria-hidden", "true");
    document.body.appendChild(d);
  }
  d.style.opacity = String(opacity);
  d.classList.toggle("black", black);
  WALL.black = black;
}

/* A press, a key or a door call on the black screen: it wakes (someone is there) and nothing else happens; the rest of the press is swallowed too. */
function wallWake(press) {
  var now = Date.now();
  WALL.inputAt = now;
  WALL.pressing = !!press;
  WALL.swallowTill = now + (press ? WALL_WAKE_HOLD_MS : WALL_WAKE_MS);
  wallLoop();
}

/* Every touch and key passes here first (on the window, before anything on the page): while the screen is black it wakes it and goes no further, and
   neither does the rest of the press that woke it: its lift and the click after it. */
function wallSwallow(e) {
  var t = e.type;
  if (WALL.black) {
    if (t === "pointerdown" || t === "touchstart" || t === "mousedown") wallWake(true);
    else if (t === "keydown") wallWake(false);
  } else if (Date.now() >= WALL.swallowTill) return;
  else if (WALL.pressing && (t === "pointerup" || t === "pointercancel" || t === "touchend" || t === "mouseup")) {
    WALL.pressing = false;
    WALL.swallowTill = Date.now() + WALL_WAKE_MS;
  } else if (!WALL.pressing && t === "click") WALL.swallowTill = 0;
  e.stopPropagation();
  if (e.cancelable && e.type !== "touchstart" && e.type !== "touchend") e.preventDefault();
}

/* The Start after timer, counted from the last touch: the wall screen shows when it has run out, unless presence says someone is close (then it waits
   for presence to change). */
function wallIdleArm() {
  clearTimeout(WALL.idle);
  WALL.idle = 0;
  var s = wallMine();
  if (!s.on || WALL.el) return;
  var left = s.idle * 1000 - (Date.now() - WALL.inputAt);
  if (left > 0) {
    WALL.idle = setTimeout(wallIdleArm, left);
    return;
  }
  if (s.presence && PRESENCE.available && PRESENCE.state === "close") return;
  wallShow();
}

/* What the wall screen is drawn for: the screen it can show now, the weather entity it uses (another once the chosen one goes away) and the settings
   that change its drawing. */
function wallShownKey(s) {
  var wid = wallWeatherId(s);
  return JSON.stringify([wallScreenFor(s, wallActive().length, wid), wid, s.protect, s.button && s.on]);
}

/* Shows the wall screen (after Start after, or as a preview). */
function wallShow() {
  if (WALL.el) return;
  clearTimeout(WALL.idle);
  WALL.idle = 0;
  var s = wallMine(),
    el = mk("div", "wall");
  document.body.appendChild(el);
  WALL.el = el;
  WALL.shown = wallShownKey(s);
  WALL.screen = wallBuild(el, wallScreenFor(s, wallActive().length, wallWeatherId(s)), s);
  if (s.button && s.on) wallButton(el);
  /* a tap closes it, except on the brightness button and its slider */
  el.addEventListener(
    "click",
    function (e) {
      e.stopPropagation();
      e.preventDefault();
      if (WALL.bri && WALL.bri.contains(e.target)) return;
      wallHide();
    },
    true
  );
  WALL.tick = setInterval(wallTick, 1000);
  wallShade(s);
}

/* The brightness button of the light popup, at the bottom right of the wall screen, moving within the corner with screen protection. Its value is the
   device's level now, never above Maximum, while it holds (wallManual). */
function wallButton(el) {
  var box = mk("div", "wall-bri"),
    prev = CUR;
  /* the button is refreshed by the wall screen's own tick, not by the page's lists of rows */
  CUR = [];
  try {
    box.appendChild(
      briControl({
        pct: function () {
          return WALL.manual !== null ? WALL.manual : Math.round(WALL.level * 100);
        },
        lit: function () {
          return true;
        },
        live: wallManual,
        commit: wallManual,
        /* an open slider is lit: it closes by itself after 5 s without a touch */
        idleMs: 5000,
      })
    );
  } finally {
    CUR = prev;
  }
  el.appendChild(box);
  WALL.bri = box;
  wallButtonPlace();
}

function wallButtonPlace() {
  if (!WALL.bri) return;
  var o = wallMine().protect ? wallButtonOffsetAt(Date.now()) : { x: 0, y: 0 };
  WALL.bri.style.transform = "translate(" + o.x + "px," + o.y + "px)";
}

/* The brightness button's value (0–100 from its slider): 1 % to Maximum, held until presence next changes, night or day comes, the room's light moves
   by 0.15 or more, or 30 minutes have passed (wallManualHolds). */
function wallManual(v) {
  var s = wallMine();
  WALL.manual = Math.max(1, Math.min(Math.round(v), s.max));
  WALL.manualFrom = { at: Date.now(), night: !!isNight(), room: wallRoomLevel(wallLight(s)) };
  wallLoop();
}

/* Each second while the wall screen shows: drawn again when what it shows has changed, else moved on. */
function wallTick() {
  if (!WALL.el) return;
  if (wallShownKey(wallMine()) !== WALL.shown) {
    wallClose();
    wallShow();
    return;
  }
  WALL.screen.tick(Date.now());
  wallButtonPlace();
  var b = WALL.bri && WALL.bri.firstChild;
  if (b && b.refresh) b.refresh();
}

/* Takes the wall screen away (its drawing, timers and sky end, and the brightness slider closes without leaving anything listening on the page). */
function wallClose() {
  if (!WALL.el) return;
  clearInterval(WALL.tick);
  if (WALL.bri) WALL.bri.firstChild.destroy();
  if (WALL.screen) WALL.screen.stop();
  WALL.el.remove();
  WALL.el = WALL.screen = WALL.bri = null;
  WALL.tick = 0;
  wallShade(wallMine());
}

/* Back to the dashboard: a tap on the wall screen, a key, or a door call (which also wakes a black screen). Start after counts again from now. */
function wallHide() {
  wallClose();
  if (WALL.black) wallWake();
  else WALL.inputAt = Date.now();
  wallIdleArm();
}

function wallBoot() {
  if (WALL.booted) return;
  WALL.booted = true;
  WALL.inputAt = Date.now();
  ["pointerdown", "pointerup", "pointercancel", "mousedown", "mouseup", "click", "keydown"].forEach(function (ev) {
    window.addEventListener(ev, wallSwallow, true);
  });
  ["touchstart", "touchend"].forEach(function (ev) {
    window.addEventListener(ev, wallSwallow, { capture: true, passive: true });
  });
  ["pointerdown", "keydown", "touchstart"].forEach(function (ev) {
    document.addEventListener(
      ev,
      function () {
        WALL.inputAt = Date.now();
        if (!WALL.el && WALL.idle) wallIdleArm();
      },
      { passive: true, capture: true }
    );
  });
  wallOnChange(function () {
    wallApply();
    wallPagesRedraw();
  });
  /* the dashboard is left for another page of Home Assistant: its sidebar comes back */
  window.addEventListener("pagehide", function () {
    wallFull(false);
  });
  /* without the list of wall devices this device's wall mode stays off (wallMine's defaults) until it arrives */
  wallDevicesBoot().then(null, function () {});
  wallApply();
  var ob = mk("div", "offbar");
  ob.setAttribute("role", "status");
  ob.textContent = _T("home_assistant_disconnected_reconnec");
  document.body.appendChild(ob);
  document.addEventListener("keydown", function (e) {
    if (WALL.el) {
      e.preventDefault();
      wallHide();
      return;
    }
    if (e.key === "Escape") {
      backStep();
      return;
    }
    var el = e.target;
    if (
      (e.key === "Enter" || e.key === " ") &&
      el &&
      el.getAttribute &&
      el.getAttribute("role") === "button"
    ) {
      e.preventDefault();
      el.click();
    }
    if (e.key === "Tab") sheetTrap(e);
  });
}
