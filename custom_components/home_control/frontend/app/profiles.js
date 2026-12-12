/* What a device can have next to its own entity, bound by the administrator with the entity selector and shown only when bound: a vacuum's map, room buttons, modes and upkeep values (`vx`), a camera's intercom (answer, reject, unlock, a call indicator: `ix`) and push to talk (`talk`), and a light's scenes taken from another entity (`sx`). Nothing here knows a brand. */

/* A map is the picture of a camera or an image entity (`/api/camera_proxy/...?token=...`, `/api/image_proxy/...`) or any picture the dashboard accepts elsewhere. */
function mapPicOk(u) {
  return imgOk(u) || (typeof u === "string" && u.length <= 300 && /^\/api\/(camera_proxy|image_proxy)\/[a-z0-9_.]+(\?token=[A-Za-z0-9._-]+)?$/i.test(u));
}

/* The kinds of entity each place accepts. */
var DSLOT = {
  "vx.map": ["camera", "image"],
  "vx.rooms": ["button", "input_button", "script", "scene", "switch"],
  "vx.modes": ["select", "input_select", "number", "input_number", "switch", "input_boolean"],
  "vx.care": ["sensor", "binary_sensor", "number", "input_number"],
  "ix.answer": ["button", "input_button", "script", "switch"],
  "ix.reject": ["button", "input_button", "script", "switch"],
  "ix.unlock": ["lock", "button", "input_button", "script", "switch"],
  "ix.ring": ["binary_sensor", "input_boolean", "event", "sensor"],
  sx: ["select", "input_select"],
};
var DSLOT_LABEL = {
  "vx.map": "px_map",
  "vx.rooms": "px_rooms",
  "vx.modes": "px_modes",
  "vx.care": "px_care",
  "ix.answer": "px_answer",
  "ix.reject": "px_reject",
  "ix.unlock": "px_unlock",
  "ix.ring": "px_call_indicator",
  sx: "px_scenes_from",
};

function dslotGet(d, path) {
  var p = path.split(".");
  return p.length === 1 ? d[p[0]] : d[p[0]] && d[p[0]][p[1]];
}

function dslotSet(d, path, v) {
  var p = path.split(".");
  if (p.length === 1) {
    if (v === undefined) delete d[p[0]];
    else d[p[0]] = v;
    return;
  }
  d[p[0]] = d[p[0]] || {};
  if (v === undefined) delete d[p[0]][p[1]];
  else d[p[0]][p[1]] = v;
}

/* One entity in one place: the current one, choosing another, clearing it. The popup is "dslot:<device key>:<place>". */
function dslotPage(b, key) {
  var i = key.lastIndexOf(":"),
    d = devAt(key.slice(0, i)),
    path = key.slice(i + 1);
  if (!d || !DSLOT[path]) return;
  var cur = dslotGet(d, path);
  b.appendChild(
    pill("plug", cur ? A(cur).friendly_name || cur : _T("ap_not_set"), {
      sub: function () {
        return cur || "";
      },
    })
  );
  b.appendChild(
    pill("search", _T("ap_choose_an_entity"), {
      tap: function () {
        pickEntity(_T(DSLOT_LABEL[path]), DSLOT[path], null, function (id) {
          dslotSet(d, path, id);
          uiChanged();
          popBack();
        });
      },
    })
  );
  if (cur)
    b.appendChild(
      pill("trash", _T("ap_clear"), {
        tap: function () {
          dslotSet(d, path, undefined);
          uiChanged();
          popBack();
        },
      })
    );
}

/* A list of entities: each with (for room buttons) a label and removal, and one to add. The popup is "dlist:<device key>:<place>". */
function dlistPage(b, key) {
  var i = key.lastIndexOf(":"),
    d = devAt(key.slice(0, i)),
    path = key.slice(i + 1);
  if (!d || !DSLOT[path]) return;
  var box = mk("div");
  b.appendChild(box);
  function items() {
    var l = dslotGet(d, path);
    if (!Array.isArray(l)) {
      l = [];
      dslotSet(d, path, l);
    }
    return l;
  }
  function draw() {
    items().forEach(function (x, n) {
      var e = typeof x === "string" ? x : x.e;
      box.appendChild(
        pill("plug", (typeof x === "object" && x.l) || A(e).friendly_name || e, {
          sub: function () {
            return e;
          },
          tap: function () {
            items().splice(n, 1);
            uiChanged();
            redrawBox(box, draw);
          },
        })
      );
      if (typeof x === "object")
        box.appendChild(
          textRow("edit", _T("rm_label"), x.l, function (v) {
            x.l = v.slice(0, 24);
            uiChanged();
          }, 24)
        );
    });
    if (items().length < 40)
      box.appendChild(
        pill("plus", _T("px_add"), {
          sub: function () {
            return _T("px_tap_an_entry_to_remove_it");
          },
          tap: function () {
            pickEntity(_T(DSLOT_LABEL[path]), DSLOT[path], null, function (id) {
              items().push(path === "vx.rooms" ? { e: id, l: "" } : id);
              uiChanged();
              redrawBox(box, draw);
            });
          },
        })
      );
  }
  draw();
}

/* The vacuum's own extras under its normal popup: the map picture (nothing is drawn over it), the room buttons, the modes and the upkeep values. */
function vacProfile(b, id) {
  var d = UIDEV[id],
    vx = (d && d.vx) || {},
    map = vacuumMapOf(id);
  var me = map && H().states[map] ? map : null;
  if (me) {
    var box = mk("div", "rb-map pane"),
      img = mk("img"),
      last = "";
    img.alt = _T("map_of_the_robot_vacuum");
    img.style.width = "100%";
    box.appendChild(img);
    b.appendChild(box);
    function paint() {
      var u = A(me).entity_picture || "";
      if (u && u !== last && mapPicOk(u)) {
        last = u;
        img.src = u;
      }
      box.style.display = last ? "" : "none";
    }
    paint();
    reg(paint);
  }
  var rooms = (vx.rooms || []).filter(function (x) {
    return H().states[x.e];
  });
  if (rooms.length) {
    b.appendChild(sep(_T("px_rooms"), "vac"));
    var grid = mk("div", "rm-grid");
    grid.style.setProperty("--rc", 3);
    rooms.forEach(function (x) {
      var t = mk("div", "rm-t pane" + (remoteUsable(x.e) ? "" : " na"), svg("vac"));
      t.setAttribute("role", "button");
      t.tabIndex = 0;
      var lab = mk("span", "rm-l");
      lab.textContent = x.l || A(x.e).friendly_name || x.e;
      t.appendChild(lab);
      t.addEventListener("click", function () {
        remotePress(x);
      });
      grid.appendChild(t);
    });
    b.appendChild(grid);
  }
  /* Modes and options: what can be set is a grid of tiles; care values and history are readings, one line each. */
  [["modes", "tune"], ["care", "wrench"]].forEach(function (g) {
    var ids = (vx[g[0]] || []).filter(function (e) {
      return H().states[e];
    });
    if (!ids.length) return;
    b.appendChild(sep(_T(DSLOT_LABEL["vx." + g[0]]), g[1]));
    entityGroups(
      b,
      ids,
      function (e) {
        return A(e).friendly_name || e;
      },
      function (e) {
        return function () {
          return apStateText(e);
        };
      }
    );
  });
}

function vacProfileEditor(box, d, key) {
  box.appendChild(sep(_T("px_extras"), "vac"));
  [["vx.map", "dslot"], ["vx.rooms", "dlist"], ["vx.modes", "dlist"], ["vx.care", "dlist"]].forEach(function (g) {
    box.appendChild(
      pill("tune", _T(DSLOT_LABEL[g[0]]), {
        sub: function () {
          var v = dslotGet(d, g[0]);
          return Array.isArray(v) ? _T("px_entities", { n: v.length }) : v || _T("ap_not_set");
        },
        tap: function () {
          showPopup(g[1] + ":" + key + ":" + g[0], true);
        },
      })
    );
  });
}

/* ---- the camera's intercom: a call indicator, answer and reject while it rings, unlock for the chosen door only ---- */

function ixRinging(ix) {
  return !ix.ring || ixState(ix) !== "idle";
}

/* The door opens through the one entity chosen for it and nothing else: if that is unavailable nothing happens and it says so. */
function ixOpen(e) {
  if (!remoteUsable(e)) {
    toast(_T("rm_not_available_right_now"));
    return;
  }
  if (dom(e) === "lock") callConfirmed("lock", "unlock", { entity_id: e });
  else {
    IXOPENED[e] = Date.now();
    remotePress({ e: e });
  }
}

/* A press on an unlock button asks first (a slide, as in a call, is the asking). */
function ixUnlock(e) {
  if (dom(e) === "lock" || !remoteUsable(e)) ixOpen(e);
  else confirmDlg(_T("px_open_the_door"), function () {
    ixOpen(e);
  });
}

/* A button that opens the door says nothing afterwards, so it counts as open for a few seconds after it was pressed; a lock says it itself. */
var IXOPENED = {};

function ixUnlocked(e) {
  if (dom(e) === "lock") return ["unlocked", "unlocking", "open", "opening"].indexOf(V_(e)) >= 0;
  return Date.now() - (IXOPENED[e] || 0) < 6000;
}

/* The padlock of an unlock button: its shackle lifts and swings open when the door is open, and drops shut again (a transition in the style sheet). */
function ixPadlock(el, e) {
  var s = el.querySelector("svg");
  if (s) s.classList.toggle("open", ixUnlocked(e));
}

function camIntercom(box, id) {
  var d = UIDEV[id],
    ix = d && d.ix;
  if (!ix || !(ix.answer || ix.reject || ix.unlock || ix.listen)) return;
  var bar = mk("div", "cix"),
    btns = {};
  [["answer", "ix-ans", "px_answer", "check"], ["reject", "ix-rej", "px_reject", "close"], ["unlock", "ix-unl", "px_unlock", "padlock"]].forEach(function (g) {
    if (!ix[g[0]]) return;
    var t = mk("div", "rnd pane " + g[1], svg(g[3]));
    t.setAttribute("role", "button");
    t.setAttribute("aria-label", _T(g[2]));
    t.title = _T(g[2]);
    t.addEventListener("click", function (e) {
      e.stopPropagation();
      if (g[0] === "unlock") ixUnlock(ix.unlock);
      else remotePress({ e: ix[g[0]] });
    });
    btns[g[0]] = t;
    bar.appendChild(t);
  });
  /* Listen: the door's audio as a live stream, from the moment the call is answered. */
  var audio = null;
  function stopListening() {
    if (audio) {
      try {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      } catch (x) {}
      audio = null;
    }
    if (btns.listen) btns.listen.classList.remove("act", "wait");
  }
  if (ix.listen) {
    var ls = mk("div", "rnd pane ix-lis", svg("volup"));
    ls.setAttribute("role", "button");
    ls.setAttribute("aria-label", _T("px_listen"));
    ls.title = _T("px_listen");
    ls.addEventListener("click", function (e) {
      e.stopPropagation();
      if (audio) {
        stopListening();
        return;
      }
      ls.classList.add("wait");
      window.HA.signPath(ix.listen).then(
        function (url) {
          var a = new Audio(url);
          audio = a;
          a.addEventListener("playing", function () {
            if (audio === a) ls.classList.replace("wait", "act");
          });
          ["ended", "error"].forEach(function (ev) {
            a.addEventListener(ev, function () {
              if (audio !== a) return;
              stopListening();
              if (ev === "error") toast(_T("px_listen_failed"));
            });
          });
          return a.play();
        }
      ).catch(function () {
        stopListening();
        toast(_T("px_listen_failed"));
      });
    });
    btns.listen = ls;
    bar.appendChild(ls);
  }
  box.appendChild(bar);
  function up() {
    if (btns.unlock) ixPadlock(btns.unlock, ix.unlock);
    var r = ixRinging(ix);
    if (btns.answer) btns.answer.style.display = r ? "" : "none";
    if (btns.reject) btns.reject.style.display = r ? "" : "none";
    if (btns.listen) {
      btns.listen.style.display = r || audio ? "" : "none";
      if (!r && audio) stopListening();
    }
    bar.classList.toggle("ring", r && !!ix.ring);
  }
  up();
  reg(up);
}

/* ---- push to talk: hold the microphone button while talking ---- */

/* Whether a camera takes audio from the dashboard, as Home Assistant says it: `camera/capabilities` answers two_way_audio for the camera, whatever its brand. Asked once for each camera; a camera that cannot be asked is taken as not taking audio. */
var CAMTALK = {};

function camTalkCan(id) {
  if (!CAMTALK[id])
    CAMTALK[id] = window.HA.camera.capabilities(id).then(
      function (c) {
        return !!c && c.two_way_audio === true;
      },
      function () {
        return false;
      }
    );
  return CAMTALK[id];
}

/* The microphone button of a camera: always when its settings say On, never when they say Off, and by default (Automatic) when Home Assistant says the camera takes audio. */
function camTalkButton(box, id, group) {
  var d = UIDEV[id],
    mode = d && d.talk;
  if (mode === "off" || !window.CameraTalk) return;
  if (mode === 1) return camTalkAdd(box, id, group);
  camTalkCan(id).then(function (can) {
    if (can && group.isConnected !== false) camTalkAdd(box, id, group);
  });
}

/* How the microphone button works (the camera's settings): "hold" talks while it is held, "press" is switched on by a tap and off by the next, "both" does either: a short tap switches it on until the next, a longer press talks until it is let go. */
function camTalkMode(id) {
  var d = UIDEV[id];
  return d && (d.tm === "press" || d.tm === "both") ? d.tm : "hold";
}

/* A press shorter than this is a tap, in "both". */
var CAMTALK_TAP = 350;

/* Talking turns the camera's sound on, so that the answer is heard. It stays on afterwards; the speaker button switches it off. */
function camTalkListen(box) {
  var vid = box && box.querySelector && box.querySelector("video");
  if (!vid || !vid.muted || box._ownSound) return;
  vid.muted = false;
  if (box._mu) box._mu.innerHTML = svg("volup");
  var playing = vid.play && vid.play();
  if (playing && playing.catch) playing.catch(function () {});
}

function camTalkAdd(box, id, group) {
  var b = mk("div", "rnd pane", svg("mic")),
    mode = camTalkMode(id),
    session = null,
    pressed = false,
    since = 0,
    label = _T(mode === "press" ? "px_tap_to_talk" : mode === "both" ? "px_tap_or_hold_to_talk" : "px_hold_to_talk");
  b.setAttribute("role", "button");
  b.setAttribute("aria-label", label);
  b.title = label;
  b.tabIndex = 0;
  b.style.touchAction = "none";
  function end() {
    pressed = false;
    b.classList.remove("act", "wait");
    b.setAttribute("aria-pressed", "false");
    if (session) {
      session.stop();
      session = null;
    }
  }
  function begin() {
    if (session) return;
    b.classList.add("act", "wait");
    b.setAttribute("aria-pressed", "true");
    camTalkListen(box);
    var s = window.CameraTalk.start(id);
    session = s;
    s.onend = function () {
      if (session === s) end();
    };
    s.ready.then(
      function () {
        if (session === s) b.classList.remove("wait");
      },
      function (err) {
        if (session === s) {
          end();
          toast((err && err.userMessage) || _T("px_talking_did_not_start"));
        }
      }
    );
  }
  b.addEventListener("pointerdown", function (e) {
    e.stopPropagation();
    e.preventDefault();
    if (mode === "press" || pressed) return;
    /* in "both", a press on a microphone that a tap left on switches it off */
    if (session) return end();
    pressed = true;
    since = Date.now();
    try {
      b.setPointerCapture(e.pointerId);
    } catch (x) {}
    begin();
  });
  b.addEventListener("pointerup", function (e) {
    e.stopPropagation();
    if (!pressed) return;
    pressed = false;
    if (mode === "both" && Date.now() - since < CAMTALK_TAP) return;
    end();
  });
  /* a press taken away (a scroll, a call) never leaves the microphone on */
  ["pointercancel", "lostpointercapture"].forEach(function (ev) {
    b.addEventListener(ev, function (e) {
      e.stopPropagation();
      if (pressed) end();
    });
  });
  function toggle() {
    if (session) end();
    else begin();
  }
  b.addEventListener("click", function (e) {
    e.stopPropagation();
    if (mode === "press") toggle();
  });
  b.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) toggle();
  });
  /* the microphone never outlives what shows it: the page going to the background, or the picture being closed (camera.js) */
  function hidden() {
    if (document.hidden) end();
  }
  document.addEventListener("visibilitychange", hidden);
  box._talkEnd = function () {
    end();
    document.removeEventListener("visibilitychange", hidden);
  };
  group.appendChild(b);
}

/* ---- a light's scenes from another entity (a select) ---- */

function lightScenesRow(b, id) {
  var d = UIDEV[id];
  if (!d || !d.sx || !H().states[d.sx]) return;
  var row = selectEnt(d.sx, _T("px_scenes"), "scene");
  row.classList.add("selrow");
  b.appendChild(row);
}

/* The setting rows of a device that offers these extras. */
function profileSettings(box, d, key) {
  if (d.kind === "vacuum") vacProfileEditor(box, d, key);
  if (d.kind === "camera") {
    box.appendChild(sep(_T("px_intercom"), "cam"));
    box.appendChild(hintRow(_T("px_push_to_talk_sub")));
    box.appendChild(
      dropRow(
        _T("px_push_to_talk"),
        ["auto", "on", "off"],
        function () {
          return d.talk === 1 ? "on" : d.talk === "off" ? "off" : "auto";
        },
        function (v) {
          if (v === "on") d.talk = 1;
          else if (v === "off") d.talk = "off";
          else delete d.talk;
          uiChanged();
        },
        "mic",
        function (v) {
          return _T("px_talk_" + v);
        }
      )
    );
    box.appendChild(
      dropRow(
        _T("px_talk_how"),
        ["hold", "press", "both"],
        function () {
          return d.tm === "press" || d.tm === "both" ? d.tm : "hold";
        },
        function (v) {
          if (v === "hold") delete d.tm;
          else d.tm = v;
          uiChanged();
        },
        "mic",
        function (v) {
          return _T("px_talk_how_" + v);
        }
      )
    );
    ["ix.answer", "ix.reject", "ix.unlock", "ix.ring"].forEach(function (path) {
      box.appendChild(
        pill("tune", _T(DSLOT_LABEL[path]), {
          sub: function () {
            return dslotGet(d, path) || _T("ap_not_set");
          },
          tap: function () {
            showPopup("dslot:" + key + ":" + path, true);
          },
        })
      );
    });
    /* the door's sound during a call, when the call indicator does not publish it (docs/intercom-contract.md, decision D-57) */
    box.appendChild(
      textRow("edit", _T("px_listen_path"), (d.ix && d.ix.listen) || "", function (v) {
        v = v.trim();
        if (v && !(/^\/api\/[A-Za-z0-9_.\/-]{1,200}$/.test(v) && v.indexOf("..") < 0)) {
          toast(_T("px_listen_path_bad"));
          return;
        }
        d.ix = d.ix || {};
        if (v) d.ix.listen = v;
        else delete d.ix.listen;
        if (!Object.keys(d.ix).length) delete d.ix;
        uiChanged();
      }, 200)
    );
    box.appendChild(hintRow(_T("px_listen_path_hint")));
  }
  if (d.kind === "light" && d.id)
    box.appendChild(
      pill("scene", _T("px_scenes_from"), {
        sub: function () {
          return d.sx || _T("ap_not_set");
        },
        tap: function () {
          showPopup("dslot:" + key + ":sx", true);
        },
      })
    );
}
