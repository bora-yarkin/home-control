/* The light popup as part of an editor: the same popup a light has on the dashboard, opened over a scene editor. The lights follow every change at once (a preview); the checkmark keeps what they show in the scene, and leaving after a change asks whether to keep it or put the lights back as they were. */

var LIT = null;

/* What each of the lights was doing, so a preview can be undone. */
function lightSnapshot(ids) {
  return lightIndividuals(ids).map(function (id) {
    var a = A(id);
    return {
      id: id,
      on: V_(id) === "on",
      brightness: a.brightness,
      hs: a.hs_color,
      k: a.color_mode === "color_temp" ? a.color_temp_kelvin : null,
    };
  });
}

function lightRestore(snap) {
  snap.forEach(function (s) {
    if (!s.on) {
      callRaw("light", "turn_off", { entity_id: s.id });
      return;
    }
    var d = { entity_id: s.id };
    if (s.brightness) d.brightness = s.brightness;
    if (s.k) d.color_temp_kelvin = s.k;
    else if (s.hs) d.hs_color = s.hs;
    callRaw("light", "turn_on", d);
  });
}

/* What the scene should make one light do: off, or on with the brightness and colour it shows now. */
function lightAct(id) {
  if (V_(id) !== "on") return { id: id, on: false };
  var a = A(id),
    act = { id: id, on: true };
  if (typeof a.brightness === "number") act.bri = Math.max(1, Math.min(100, Math.round(a.brightness / 2.55)));
  /* A light playing an effect is kept as that effect, not as the colour it passes through. */
  if (a.effect && a.effect !== "off") act.fx = a.effect;
  else if (a.color_mode === "color_temp" && a.color_temp_kelvin) act.col = { k: Math.round(a.color_temp_kelvin) };
  else {
    var hs = lpHs(id);
    if (hs) act.col = { h: Math.round(hs[0]), s: Math.round(hs[1]) };
  }
  return act;
}

/* The acts for what the popup shows: a group that was separated gives one act for each light, lights joined by hand give each of their lights the same. */
function lightActsOf(S, id) {
  var units = S ? lpVisible(S) : [{ key: id, cmd: [id] }],
    out = [],
    seen = {};
  units.forEach(function (u) {
    (u.virtual ? u.cmd : [u.key]).forEach(function (e) {
      if (!seen[e]) {
        seen[e] = 1;
        out.push(lightAct(e));
      }
    });
  });
  return out;
}

/* Opens the light popup for editing. o: { id, name, icon, onTick(acts) }. */
function openLightEditor(o) {
  LIT = { id: o.id, name: o.name, icon: o.icon, onTick: o.onTick, S: null };
  showPopup("light-edit", true, o.after || true);
}

function lightEditDef() {
  var lt = LIT;
  return {
    title: lt.name,
    icon: lt.icon || "light",
    build: function (b) {
      var snap = lightSnapshot([lt.id]);
      lightPopup(b, lt.id, {
        ready: function (S) {
          lt.S = S;
        },
      });
      /* The light shows what it is changed to while this is open. Closing after a change asks; the checkmark puts the light's settings into the scene. */
      guardUnsaved({
        dirty: function () {
          return JSON.stringify(lightSnapshot([lt.id])) !== JSON.stringify(snap);
        },
        save: function (leave) {
          lt.onTick(lightActsOf(lt.S, lt.id));
          POPGUARD = null;
          leave();
          return true;
        },
        discard: function () {
          lightRestore(snap);
        },
      });
    },
  };
}

/* The same for several lights at once (a room's, a scene's): the light popup of the group, opened over whatever asks for it. Every light may be switched on from it, the lights follow each change at once, and the checkmark keeps what they show: o.onSave(acts) gets one act for each light and answers true (or a promise of true) when it kept them, false when it did not (the popup stays open). Leaving after a change asks; discarding puts the lights back as they were. o: { name, icon, lights, candidates() (other lights that can be added), onSave(acts, lights), onCancel(), actions, after }. `actions` is a list of { icon, label, run(lights) }, round buttons in the panel's bar that change them all at once: `run` sets the lights (answering false, or a promise that fails, when it did not) and the checkmark keeps what they then show. `onCancel` is told when the editor is left without saving. With `candidates` the tiles can be taken out of the scene (one light stays) and lights of that list added. */
var LIE = null;

function openLightsEditor(o) {
  LIE = { name: o.name, icon: o.icon, lights: o.lights.slice(), onSave: o.onSave, onCancel: o.onCancel || null, actions: o.actions || [], candidates: o.candidates || null };
  lightsSteady(LIE.lights, function () {
    showPopup("lights-edit", true, o.after || true);
  });
}

/* Calls `done` once the lights have stopped changing. */
function lightsSteady(lights, done) {
  /* The popup groups the lights that look the same when it opens. Lights changed just before (a scene played to edit it) report one by one, so it waits until they have stopped changing, or the grouping would be of how they were and not of how they are. */
  var last = JSON.stringify(lightSnapshot(lights)),
    steady = Date.now(),
    began = steady;
  (function check() {
    var now = Date.now(),
      cur = JSON.stringify(lightSnapshot(lights));
    if (cur !== last) {
      last = cur;
      steady = now;
    }
    if (now - steady >= 600 || now - began >= 4000) {
      done();
      return;
    }
    setTimeout(check, 150);
  })();
}

function lightsEditDef() {
  var le = LIE;
  return {
    title: le.name,
    icon: le.icon || "lights",
    build: function (b) {
      var snap = lightSnapshot(le.lights),
        first = le.lights.slice(),
        acted = false,
        cancelled = false,
        pending = null;
      LMASTER["edit"] = le.lights;
      LMASTER_NAME["edit"] = le.name;
      LMASTER_ALL["edit"] = true;
      /* Taking a light out or adding one draws the popup again with the lights it has now. */
      function redraw() {
        LMASTER["edit"] = le.lights;
        b.textContent = "";
        draw();
      }
      function draw() {
        lightsMasterPopup(b, "edit");
        /* The actions are round buttons of the panel's own bar, before the brightness; a panel without that bar (no colour to set) has them under it. */
        var bar = b.querySelector && b.querySelector(".lp-bar-r");
        le.actions.forEach(function (action) {
          var button = mk("button", "lp-act", svg(action.icon));
          button.type = "button";
          button.setAttribute("aria-label", action.label);
          button.title = action.label;
          button.addEventListener("click", function () {
            run(action, button);
          });
          if (bar) bar.insertBefore(button, bar.lastChild);
          else b.appendChild(button);
        });
      }
      /* One action at a time. The popup is drawn again when the lights have taken it, because which of them look alike has changed. */
      function run(action, row) {
        if (pending) return;
        row.classList.add("busy");
        row.setAttribute("aria-busy", "true");
        pending = new Promise(function (resolve) {
          function failed() {
            pending = null;
            row.classList.remove("busy");
            row.setAttribute("aria-busy", "false");
            resolve();
          }
          Promise.resolve(action.run(le.lights.slice())).then(function (ok) {
            if (ok === false) return failed();
            acted = true;
            lightsSteady(le.lights, function () {
              pending = null;
              if (LIE === le && POPGUARD) redraw();
              resolve();
            });
          }, failed);
        });
      }
      function cancel() {
        if (cancelled) return;
        cancelled = true;
        if (le.onCancel) le.onCancel();
      }
      LMASTER_MEMBERS["edit"] = le.candidates
        ? {
            lights: function () {
              return le.lights;
            },
            candidates: function () {
              return le.candidates().filter(function (id) {
                return le.lights.indexOf(id) < 0;
              });
            },
            add: function (id) {
              le.lights = le.lights.concat([id]);
              redraw();
            },
            remove: function (id) {
              le.lights = le.lights.filter(function (x) {
                return x !== id;
              });
              redraw();
            },
          }
        : null;
      draw();
      guardUnsaved({
        dirty: function () {
          return acted || !!pending || JSON.stringify(lightSnapshot(le.lights)) !== JSON.stringify(snap) || le.lights.join() !== first.join();
        },
        clean: cancel,
        save: function (leave) {
          var kept = function () {
            return le.onSave(lightUnits(le.lights).map(lightAct), le.lights.slice());
          };
          /* an action still reaching the lights is waited for, so that what is kept is what it made */
          return Promise.resolve(pending ? pending.then(kept) : kept()).then(function (ok) {
            if (ok === false) return false;
            POPGUARD = null;
            leave();
            return true;
          });
        },
        discard: function () {
          lightRestore(snap);
          cancel();
        },
      });
    },
  };
}
