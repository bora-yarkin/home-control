/* Settings, Siri and HomeKit: what is in the Home app, and adding to it (decisions D-23, D-24 and D-82). Administrators only.

   The page lists only what the HomeKit Bridge shows, by room, with a search. Add leads to one list for each kind of thing: scenes, all lights off, devices, a number as a dimmer. A tap on
   something in the Home app opens its own page, with its settings and Remove.
   Scenes, all lights off and dimmers are accessories the integration makes (accessories.py): a switch that starts any scene and can stay on while it plays, a switch that turns lights off, and a light
   that is a dimmer for a number. Devices are on the bridge as they are (homekit.js). Nothing here knows a brand. */

var SHARE = { bridge: null, bridges: 0, published: {}, tv: {}, made: null, keep: false, ready: false, failed: false };

/* A live scene's entity is the one Home Control made for it; every other scene is its own entity. */
function shareEntity(it) {
  return it.live ? SHARE.published[it.live] || "" : it.entity;
}

/* Every scene there is, of any integration and the dashboard's own, and the switches a plus integration calls a sync. */
function shareItems() {
  var h = H(),
    items = [];
  (STORE.scenes || []).forEach(function (sc) {
    if (sc.live)
      items.push({ group: "live", key: "live:" + sc.id, name: sc.name || sc.id, icon: liveIcon(sc), live: liveId(sc.id), sc: sc });
  });
  Object.keys(h.states).forEach(function (id) {
    var kind = dom(id) === "scene" ? pluginSceneKind(id) : null;
    if (dom(id) === "scene" && !A(id).live)
      items.push({
        group: "scene",
        key: id,
        name: sharePlainName(id),
        icon: kind && typeof kind.icon === "string" ? kind.icon : "scene",
        entity: id,
        hg: kind ? sceneGroupOf(id) : null,
      });
    else if (dom(id) === "switch" && (pluginDeviceKind(id) || {}).sync)
      items.push({ group: "sync", key: id, name: A(id).friendly_name || id, icon: pluginDeviceKind(id).icon || "sparkle", entity: id });
  });
  return items.sort(shareByName);
}

function shareByName(a, b) {
  return String(a.name).localeCompare(String(b.name), undefined, { numeric: true });
}

/* A scene's own name: what its integration calls it, or its name without the room's in front ("Bedroom Dim" is Dim in Bedroom). */
function sharePlainName(id) {
  var a = A(id),
    full = a.friendly_name || id,
    room = areaName(id);
  if (typeof a.name === "string" && a.name) return a.name;
  return room && full.length > room.length + 1 && full.slice(0, room.length + 1).toLowerCase() === room.toLowerCase() + " " ? full.slice(room.length + 1) : full;
}

/* The room a thing is listed under; "" when it has none. */
function shareRoom(it) {
  var e = shareEntity(it);
  return (e && areaName(e)) || "";
}

/* Things by room, the rooms by name and what has no room last: [{ room, items }]. */
function shareByRoom(items) {
  var by = {};
  items.forEach(function (it) {
    (by[it.room] = by[it.room] || []).push(it);
  });
  return Object.keys(by)
    .sort(function (a, b) {
      return (a ? 0 : 1) - (b ? 0 : 1) || a.localeCompare(b);
    })
    .map(function (room) {
      return { room: room, items: by[room].sort(shareByName) };
    });
}

/* The things that have every word of the search in their name, room or kind. */
function shareFind(items, q) {
  var words = norm(q || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return items.filter(function (it) {
    var hay = norm([it.name, it.room, it.what, it.note].join(" "));
    return words.every(function (w) {
      return hay.indexOf(w) >= 0;
    });
  });
}

function shareMade(kind, source, area) {
  return (SHARE.made || []).filter(function (m) {
    return m.kind === kind && m.source === (source || "") && m.area === (area || "");
  })[0];
}

var SHARE_MADE = {
  scene: { icon: "scene", what: "hk_what_scene" },
  off: { icon: "power", what: "hk_what_off" },
  number: { icon: "bright", what: "hk_what_number" },
};

/* What the Home app has: each as { entity, name, room, icon, what, made, dev, gone }. */
function shareShown() {
  if (!SHARE.bridge) return [];
  var ids = {},
    byEntity = {},
    made = {};
  SHARE.bridge.listed.forEach(function (id) {
    ids[id] = 1;
  });
  Object.keys(SHARE.bridge.exposed).forEach(function (id) {
    if (SHARE.bridge.exposed[id]) ids[id] = 1;
  });
  hkDevices().forEach(function (d) {
    byEntity[d.entity] = d;
  });
  shareItems().forEach(function (s) {
    if (shareEntity(s)) byEntity[shareEntity(s)] = { name: s.name, icon: s.icon, what: _T(s.group === "sync" ? "share_group_sync" : "hk_what_scene"), scene: s.group !== "sync" };
  });
  (SHARE.made || []).forEach(function (m) {
    if (m.entity_id) made[m.entity_id] = m;
  });
  return Object.keys(ids).map(function (id) {
    var m = made[id],
      known = byEntity[id];
    if (m)
      return {
        entity: id,
        name: m.name,
        room: ((H().areas || {})[m.room] || {}).name || "",
        icon: SHARE_MADE[m.kind].icon,
        what: _T(SHARE_MADE[m.kind].what),
        note: m.keep_on ? _T("hk_stays_on") : "",
        made: m,
        gone: !m.found,
      };
    return {
      entity: id,
      name: known ? known.name : A(id).friendly_name || id,
      room: areaName(id),
      icon: known ? known.icon : "plug",
      what: known ? known.what : _T("hk_what_other"),
      dev: known && !known.scene ? known : null,
      scene: !!(known && known.scene),
      gone: !S(id),
    };
  });
}

function shareLoad(done) {
  SHARE.failed = false;
  HA.sharing
    .published()
    .then(function (r) {
      SHARE.published = {};
      Object.keys((r && r.scenes) || {}).forEach(function (k) {
        if (r.scenes[k]) SHARE.published[k] = r.scenes[k];
      });
      /* an integration from before accessories says it does not know the command: the page then offers what it did */
      return HA.sharing.accessories().then(
        function (a) {
          SHARE.made = (a && a.items) || [];
        },
        function () {
          SHARE.made = null;
        }
      );
    })
    .then(function () {
      var ids = shareItems()
        .map(shareEntity)
        .concat(
          hkDevices().map(function (it) {
            return it.entity;
          }),
          (SHARE.made || []).map(function (m) {
            return m.entity_id;
          })
        )
        .filter(function (x) {
          return x;
        });
      return HA.sharing.homekit(ids);
    })
    .then(function (r) {
      var all = (r && r.bridges) || [],
        mine = all.filter(function (b) {
          return b.editable;
        })[0];
      SHARE.bridges = all.length;
      SHARE.bridge = mine || null;
      return HA.sharing.tvHome().then(
        function (t) {
          SHARE.tv = (t && t.calls) || {};
        },
        function () {
          SHARE.tv = {};
        }
      );
    })
    .then(function () {
      SHARE.ready = true;
      done();
    })
    .catch(function () {
      SHARE.failed = true;
      SHARE.ready = true;
      done();
    });
}

function shareFail(e) {
  toast((e && e.message) || _T("that_scene_could_not_be_shared"));
}

/* Makes sure the integration has the live scene (and its area), which gives it an entity; the entity id. */
function shareLiveEntity(it) {
  if (SHARE.published[it.live]) return Promise.resolve(SHARE.published[it.live]);
  var ar = liveSceneArea(it.sc),
    pa = ar && liveAreaPayload(ar),
    ps = liveScenePayload(it.sc);
  if (!pa || !ps) return Promise.reject(new Error(_T("this_scene_has_no_area")));
  return Promise.resolve(callRaw("home_control", LIVESVC.area, pa))
    .then(function () {
      return callRaw("home_control", LIVESVC.scene, ps);
    })
    .then(function () {
      return HA.sharing.published();
    })
    .then(function (r) {
      var entity = (r && r.scenes && r.scenes[it.live]) || "";
      if (!entity) throw new Error(_T("that_scene_could_not_be_shared"));
      SHARE.published[it.live] = entity;
      return entity;
    });
}

/* Puts a scene in the Home app: a switch the integration makes for it, which stays on while it plays when `keep` says so. A sync switch is there as itself. */
function shareAddScene(it, keep) {
  return (it.live ? shareLiveEntity(it) : Promise.resolve(it.entity)).then(function (entity) {
    if (it.group === "sync" || !SHARE.made) return shareExpose(entity, true);
    return shareMake({ kind: "scene", source: entity, name: it.name, keep_on: !!keep });
  });
}

function shareExpose(entity, on, type) {
  return HA.sharing.expose(SHARE.bridge.entry_id, entity, on, type).then(function () {
    SHARE.bridge.exposed[entity] = on;
    SHARE.bridge.listed = SHARE.bridge.listed.filter(function (id) {
      return id !== entity;
    });
    if (on) SHARE.bridge.listed.push(entity);
  });
}

/* Makes an accessory; the lists follow without asking for everything again. */
function shareMake(what) {
  return HA.sharing.makeAccessory(Object.assign({ entry_id: SHARE.bridge.entry_id, name: what.name }, what, { name: String(what.name).slice(0, 64) })).then(function (r) {
    SHARE.made = r.items;
    var mine = r.items.filter(function (m) {
      return m.id === r.id;
    })[0];
    SHARE.bridge.exposed[mine.entity_id] = true;
    if (what.source) {
      SHARE.bridge.exposed[what.source] = false;
      SHARE.bridge.listed = SHARE.bridge.listed.filter(function (id) {
        return id !== what.source;
      });
    }
    return mine;
  });
}

function shareRemove(it) {
  if (it.made)
    return HA.sharing.deleteAccessory(it.made.id).then(function (r) {
      SHARE.made = r.items;
      delete SHARE.bridge.exposed[it.entity];
      SHARE.bridge.listed = SHARE.bridge.listed.filter(function (id) {
        return id !== it.entity;
      });
    });
  if (it.dev && it.dev.tv)
    return new Promise(function (done) {
      hkSetDevice(it.dev, false, done);
    });
  return shareExpose(it.entity, false);
}

/* ---- the page ---- */

/* A search over a list: the field, then what `draw(box, query)` puts under it, again at every letter. */
function shareSearch(b, draw) {
  var w = mk("div", "sqw pane", svg("search")),
    inp = mk("input", "sq"),
    box = mk("div"),
    q = "";
  inp.type = "text";
  inp.placeholder = _T("search");
  inp.setAttribute("aria-label", _T("search"));
  inp.setAttribute("autocomplete", "off");
  inp.setAttribute("autocapitalize", "off");
  w.appendChild(inp);
  b.appendChild(w);
  b.appendChild(box);
  function again() {
    redrawBox(box, function () {
      draw(box, q);
    });
  }
  inp.addEventListener("input", function () {
    q = inp.value;
    again();
  });
  again();
}

/* The rows of a list by room, a heading for each. */
function shareRooms(box, items, row) {
  shareByRoom(items).forEach(function (g) {
    box.appendChild(sep(g.room || _T("hk_no_room"), "home"));
    g.items.forEach(function (it) {
      box.appendChild(row(it));
    });
  });
}

function shareShownRow(it) {
  return pill(it.icon, it.name, {
    sub: function () {
      return it.gone ? _T("hk_gone") : [it.what === it.name ? "" : it.what, it.note].filter(Boolean).join(" · ");
    },
    tap: function () {
      showPopup("share-item:" + it.entity, true);
    },
  });
}

var SHARE_SEARCH_FROM = 9;

function sharePage(b) {
  var box = mk("div");
  b.appendChild(box);
  function draw() {
    if (!SHARE.ready) {
      box.appendChild(hintRow(_T("loading")));
      return;
    }
    if (SHARE.failed) {
      box.appendChild(hintRow(_T("share_unavailable")));
      return;
    }
    hkBridgeBlock(box, again);
    if (SHARE.bridge) {
      var shown = shareShown();
      box.appendChild(
        pill("plus", _T("hk_add"), {
          kind: "other",
          tap: function () {
            showPopup("share-add", true);
          },
        })
      );
      if (!shown.length) box.appendChild(hintRow(_T("hk_nothing_yet")));
      else if (shown.length < SHARE_SEARCH_FROM) shareRooms(box, shown, shareShownRow);
      else
        shareSearch(box, function (list, q) {
          var found = shareFind(shown, q);
          if (!found.length) list.appendChild(pill("info", _T("nothing_found"), {}));
          shareRooms(list, found, shareShownRow);
        });
    }
    box.appendChild(sep(_T("hk_more"), "info"));
    hkBridgeRow(box);
    box.appendChild(
      pill("mic", _T("run_it_from_shortcuts"), {
        kind: "other",
        tap: function () {
          showPopup("share-how:", true);
        },
      })
    );
  }
  function again() {
    redrawBox(box, draw);
  }
  redrawBox(box, draw);
  shareLoad(again);
}

/* One thing of the Home app: what it does there, its settings, and Remove. */
function shareItemPage(b, entity) {
  var box = mk("div");
  b.appendChild(box);
  function it() {
    return shareShown().filter(function (x) {
      return x.entity === entity;
    })[0];
  }
  function again() {
    redrawBox(box, draw);
  }
  function draw() {
    var x = it();
    if (!x) {
      box.appendChild(hintRow(_T("hk_gone")));
      return;
    }
    var m = x.made;
    if (m) {
      box.appendChild(hintRow(_T("hk_name_hint")));
      box.appendChild(
        textRow(
          "edit",
          _T("act_name"),
          m.name,
          function (v) {
            if (v && v !== m.name) shareChange(m, { name: v }, again);
          },
          64
        )
      );
    }
    box.appendChild(
      pill(x.icon, x.what, {
        kind: "other",
        sub: function () {
          return x.gone ? _T("hk_gone") : shareMadeFrom(x);
        },
      })
    );
    if (SHARE.made && ((m && m.kind === "scene") || x.scene)) {
      box.appendChild(
        pill("power", _T("hk_keep_on"), {
          on: function () {
            return !!(m && m.keep_on);
          },
          sub: function () {
            return _T(m && m.keep_on ? "hk_keep_on_yes" : "hk_keep_on_no");
          },
          tap: function () {
            if (m) shareChange(m, { keep_on: !m.keep_on }, again);
            else
              confirmDlg(_T("hk_convert_ask"), function () {
                shareMake({ kind: "scene", source: entity, name: x.name, keep_on: true })
                  .then(function (made) {
                    entity = made.entity_id;
                    again();
                  })
                  .catch(shareFail);
              });
          },
        })
      );
      if (m && m.keep_on) box.appendChild(hintRow(_T("hk_keep_on_off_hint")));
    }
    if (m && m.kind === "off") box.appendChild(hintRow(_T("hk_off_hint")));
    if (m && m.kind === "number") box.appendChild(hintRow(_T("hk_number_hint")));
    if (x.dev && x.dev.tv)
      box.appendChild(
        pill("home", _T("hk_info_is_home"), {
          on: function () {
            return !!SHARE.tv[entity];
          },
          sub: function () {
            return SHARE.tv[entity] ? _T("on_cap") : _T("off");
          },
          tap: function () {
            hkSetTvHome(x.dev, !SHARE.tv[entity], again);
          },
        })
      );
    stgActions(
      box,
      [
        pill("trash", _T("hk_remove"), {
          tap: function () {
            confirmDlg(
              _T("hk_remove_ask", { x: x.name }),
              function () {
                shareRemove(x).then(popBack).catch(shareFail);
              },
              _T("remove_word")
            );
          },
        }),
      ],
      null
    ).lastChild.classList.add("danger");
  }
  redrawBox(box, draw);
}

function shareChange(m, what, done) {
  HA.sharing
    .changeAccessory(m.id, what)
    .then(function (r) {
      SHARE.made = r.items;
      done();
    })
    .catch(shareFail);
}

/* What an accessory is made from, in words. */
function shareMadeFrom(x) {
  var m = x.made;
  if (!m) return x.room || "";
  if (m.area) return _T("hk_every_light_of", { x: ((H().areas || {})[m.area] || {}).name || "" });
  return A(m.source).friendly_name || m.source;
}

/* ---- adding ---- */

function shareAddPage(b) {
  var kinds = [
    ["scene", "scene", "hk_add_scene", "hk_add_scene_sub"],
    ["off", "power", "hk_add_off", "hk_add_off_sub"],
    ["device", "plug", "hk_add_device", "hk_add_device_sub"],
    ["number", "bright", "hk_add_number", "hk_add_number_sub"],
  ];
  kinds.forEach(function (k) {
    if (!SHARE.made && (k[0] === "off" || k[0] === "number")) return;
    b.appendChild(
      pill(k[1], _T(k[2]), {
        kind: "other",
        sub: function () {
          return _T(k[3]);
        },
        tap: function () {
          showPopup("share-add:" + k[0], true);
        },
      })
    );
  });
  b.appendChild(
    pill("search", _T("hk_add_another"), {
      kind: "other",
      sub: function () {
        return _T("hk_add_another_sub");
      },
      tap: function () {
        pickEntity(_T("hk_add_another"), HK_PICK, null, function (id) {
          shareExpose(id, true)
            .then(function () {
              toast(_T("hk_added"));
            })
            .catch(shareFail);
        }, function (id) {
          return !!SHARE.bridge.exposed[id] || SHARE.bridge.listed.indexOf(id) >= 0;
        });
      },
    })
  );
}

/* What can be added of a kind, each as { name, room, icon, what, shown() the entity it has in the Home app or "", add() }. */
function shareChoices(kind) {
  if (kind === "scene") return shareItems().map(shareSceneChoice);
  if (kind === "off") return shareOffChoices();
  if (kind === "number") return shareNumberChoices();
  return hkDevices()
    .filter(function (d) {
      return d.group !== "other";
    })
    .map(function (d) {
      return {
        name: d.name,
        room: areaName(d.entity),
        icon: d.icon,
        what: d.what,
        shown: function () {
          return hkExposed(d) ? d.entity : "";
        },
        add: function () {
          return new Promise(function (done) {
            hkSetDevice(d, true, done);
          });
        },
      };
    });
}

function shareMadeEntity(kind, source, area) {
  var m = shareMade(kind, source, area);
  return (m && m.entity_id) || "";
}

function shareSceneChoice(it) {
  return {
    name: it.name,
    room: shareRoom(it) || (it.sc && (UIROOM[it.sc.room] || {}).name) || "",
    icon: it.icon,
    what: it.hg ? _T(it.hg.type === "zone" ? "src_group_zone" : "src_group_room") + " · " + it.hg.name : it.group === "live" ? _T("live_scene") : it.group === "sync" ? _T("share_group_sync") : "",
    shown: function () {
      var e = shareEntity(it);
      return shareMadeEntity("scene", e) || (e && SHARE.bridge.exposed[e] ? e : "");
    },
    add: function () {
      return shareAddScene(it, SHARE.keep);
    },
  };
}

/* How many lights a light group says it stands for: the entities of a group made in Home Assistant, or the names a maker's room or zone lists. Two groups of one name are told apart by it. */
function shareInside(id) {
  var a = A(id);
  return ((a.entity_id && a.entity_id.length) || (Array.isArray(a.lights) && a.lights.length) || 0) + "";
}

/* A light that stands for several is turned off with one command; an area's lights one by one. */
function shareOffChoices() {
  var h = H(),
    out = [],
    count = {};
  function choice(name, room, icon, what, source, area) {
    return {
      name: name,
      room: room,
      icon: icon,
      what: what,
      shown: function () {
        return shareMadeEntity("off", source, area);
      },
      add: function () {
        var make = { kind: "off", name: _T(area || name === room ? "hk_x_lights_off" : "hk_x_off", { x: name }) };
        if (area) make.area = area;
        else make.source = source;
        return shareMake(make);
      },
    };
  }
  Object.keys(h.states).forEach(function (id) {
    var e = h.entities && h.entities[id];
    if (dom(id) !== "light" || (e && e.hidden)) return;
    if (isLightGroup(id)) out.push(choice(A(id).friendly_name || id, areaName(id), "lights", _T("hk_off_group", { n: shareInside(id) }), id, ""));
    var ar = areaIdOf(id);
    if (ar) count[ar] = (count[ar] || 0) + 1;
  });
  Object.keys(count).forEach(function (ar) {
    var area = (h.areas || {})[ar];
    if (area) out.push(choice(area.name, area.name, "home", _T("hk_off_area", { n: count[ar] }), "", ar));
  });
  return out;
}

function shareNumberChoices() {
  var h = H();
  return Object.keys(h.states)
    .filter(function (id) {
      var e = h.entities && h.entities[id];
      return (dom(id) === "number" || dom(id) === "input_number") && !(e && e.hidden);
    })
    .map(function (id) {
      var a = A(id),
        unit = a.unit_of_measurement ? " " + a.unit_of_measurement : "";
      return {
        name: a.friendly_name || id,
        room: areaName(id),
        icon: "bright",
        what: isFinite(a.min) && isFinite(a.max) ? _T("hk_from_to", { a: a.min, b: a.max }) + unit : "",
        shown: function () {
          return shareMadeEntity("number", id);
        },
        add: function () {
          return shareMake({ kind: "number", source: id, name: a.friendly_name || id });
        },
      };
    });
}

/* The list of one kind: rooms that open at a tap, or everything that matches the search. What is in the Home app already says so and opens its page. */
function shareAddKind(b, kind) {
  function row(c) {
    var busy = false;
    return pill(c.icon, c.name, {
      check: function () {
        return !!c.shown();
      },
      sub: function () {
        return c.what;
      },
      tap: function () {
        if (c.shown()) {
          showPopup("share-item:" + c.shown(), true);
          return;
        }
        if (busy) return;
        busy = true;
        c.add()
          .then(function () {
            toast(_T("hk_added"));
          })
          .catch(shareFail)
          .then(function () {
            busy = false;
            refresh();
          });
      },
    });
  }
  if (!SHARE.bridge) {
    b.appendChild(hintRow(_T("share_no_bridge_short")));
    return;
  }
  if (kind === "scene" && SHARE.made) {
    /* it is above the list, and redrawing the list forgets what was drawn before it: this row paints itself */
    var keep = pill("power", _T("hk_keep_on"), {
      on: function () {
        return SHARE.keep;
      },
      sub: function () {
        return _T(SHARE.keep ? "hk_keep_on_yes" : "hk_keep_on_no");
      },
      tap: function () {
        SHARE.keep = !SHARE.keep;
        keep.refresh();
      },
    });
    keep.refresh();
    b.appendChild(keep);
  }
  if (kind === "off") b.appendChild(hintRow(_T("hk_off_pick_hint")));
  if (kind === "number") b.appendChild(hintRow(_T("hk_number_hint")));
  shareSearch(b, function (box, q) {
    var all = shareFind(shareChoices(kind), q);
    if (!all.length) box.appendChild(pill("info", _T("nothing_found"), {}));
    if (q.trim() || all.length < SHARE_SEARCH_FROM) {
      shareRooms(box, all, row);
      return;
    }
    shareByRoom(all).forEach(function (g) {
      foldBlock(box, "share:" + kind + ":" + g.room, g.room || _T("hk_no_room"), g.items.length, function (body) {
        g.items.forEach(function (c) {
          body.appendChild(row(c));
        });
        refresh();
      });
    });
  });
}

/* How to find a scene in the Shortcuts app, and its exact name. */
function shareHowPage(b, id) {
  var name = A(id).friendly_name || id;
  if (id) b.appendChild(
    pill("scene", name, {
      sub: function () {
        return id;
      },
      tap: function () {
        if (navigator.clipboard && navigator.clipboard.writeText)
          navigator.clipboard.writeText(name).then(
            function () {
              toast(_T("copied"));
            },
            function () {}
          );
      },
    })
  );
  b.appendChild(hintRow(_T("share_how")));
  [_T("share_how_1"), _T("share_how_2"), _T("share_how_3")].forEach(function (t) {
    b.appendChild(hintRow(t));
  });
}
