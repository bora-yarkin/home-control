/* The Popup widget: a row that opens a popup of the administrator's own choosing (decision D-40). What is in a popup is a Section of the same page marked `of` the widget's id: it is
   never drawn on the page, and everything that works on a Section's devices (adding, settings, widgets, counting) works on it. */

function popupSection(scope, wid, make) {
  var sc = scopeKey(scope),
    arr = secOrder(sc),
    s = arr.filter(function (x) {
      return x.of === wid;
    })[0];
  if (!s && make) {
    s = { id: newSecId(arr), k: "devs", hide: false, of: wid, devs: [] };
    arr.push(s);
    setSecOrder(sc, arr);
  }
  return s || null;
}

/* The page a popup widget is on, also when it is inside another popup. */
function popupScope(d) {
  return ["home"].concat(Object.keys(UIROOM)).filter(function (id) {
    return secOrder(scopeKey(id)).some(function (s) {
      return (s.devs || []).indexOf(d) >= 0;
    });
  })[0];
}

/* A popup widget moved to another page takes what is in it along, popups inside it too. */
function popupFollow(d, to) {
  if (!d || d.w !== "popup") return;
  var target = secOrder(scopeKey(to));
  ["home"].concat(Object.keys(UIROOM)).forEach(function (from) {
    if (from === to) return;
    var arr = secOrder(scopeKey(from)),
      own = arr.filter(function (s) {
        return s.of === d.wid;
      })[0];
    if (!own) return;
    setSecOrder(scopeKey(from), arr.filter(function (s) { return s !== own; }));
    if (target.some(function (s) { return s.id === own.id; })) own.id = newSecId(target);
    target.push(own);
    setSecOrder(scopeKey(to), target);
    (own.devs || []).forEach(function (x) {
      popupFollow(x, to);
    });
  });
}

function popupItems(scope, wid) {
  var s = popupSection(scope, wid);
  return ((s && s.devs) || []).filter(function (d) {
    return !d.hide && itemShown(d) && !(d.id && modeOf(d.id).mode === "hide");
  });
}

/* The popup itself: its devices and widgets drawn exactly as a Section draws them. */
function popupBody(b, scope, wid, name, rep) {
  var s = popupSection(scope, wid),
    was = CURSCOPE,
    sec = CURSEC,
    wasRep = REP;
  if (!s || !popupItems(scope, wid).length) {
    b.appendChild(hintRow(_T("popup_empty")));
    if (ISADMIN)
      b.appendChild(
        pill("plus", _T("popup_add"), {
          tap: function () {
            popupAddTo(scope, wid, name);
          },
        })
      );
    return;
  }
  CURSCOPE = scopeKey(scope);
  CURSEC = s;
  /* a repeated popup is drawn for one entity: `@` in its widgets is that entity (app/monitor.js) */
  if (rep) REP = rep;
  try {
    var rows = [];
    popupItems(scope, wid).forEach(function (d) {
      var r = deviceItem(d, false);
      if (r) rows.push(r);
    });
    var wide = rows.some(function (r) {
        return r.classList.contains("wgt");
      }),
      box = mk("div", wide ? "wgrid" : "");
    rows.forEach(function (r) {
      box.appendChild(r);
    });
    b.appendChild(box);
  } finally {
    CURSCOPE = was;
    CURSEC = sec;
    REP = wasRep;
  }
}

function popupAddTo(scope, wid, name) {
  var s = popupSection(scope, wid, true);
  /* the Add popup names where it adds to */
  if (name) s.t = String(name).slice(0, 40);
  uiChanged();
  showPopup("manage-add:~" + scope + "~" + s.id, true);
}

/* What is in a popup Section, in its order (drag to change it), each opening its settings, and Add. */
function popupList(box, scope, s, redraw, add) {
  var items = (s && s.devs) || [],
    list = mk("div"),
    rows = [];
  items.forEach(function (x, i) {
    var r = pill(x.icon || "plug", x.name, {
      sub: function () {
        return x.hide ? _T("hidden") : x.id || "";
      },
      tap: function () {
        showPopup("manage-dev:~" + scope + "~" + s.id + ":" + i, true);
      },
    });
    rows.push(r);
    list.appendChild(r);
  });
  box.appendChild(list);
  if (rows.length > 1)
    makeSortable(list, rows, function (from, to) {
      items.splice(to, 0, items.splice(from, 1)[0]);
      uiChanged();
      setTimeout(redraw, 250);
    });
  box.appendChild(pill("plus", _T("popup_add"), { tap: add }));
}

/* The widget's settings: what is in the popup, in its order, and Add. */
function popupSettings(box, d, save) {
  var scope = popupScope(d);
  if (!scope) return;
  box.appendChild(hintRow(_T(d.wx.rep ? "mon_repeat_popup_hint" : "popup_settings_hint")));
  popupList(box, scope, popupSection(scope, d.wid), save, function () {
    popupAddTo(scope, d.wid, d.name);
  });
  repSettings(box, d, save);
}

/* ---- blocks added to a device's popup (decision D-47) ----
   A popup Section that belongs to a popup instead of a widget: it has `pk`, the popup's key, so whatever works in a popup (devices, widgets, popups inside it) works here. */
function moreSection(key) {
  var pages = ["home"].concat(Object.keys(UI.layout.rooms));
  for (var i = 0; i < pages.length; i++) {
    var arr = pages[i] === "home" ? UI.layout.home : UI.layout.rooms[pages[i]],
      s = (arr || []).filter(function (x) {
        return x.pk === key && x.of;
      })[0];
    if (s) return { scope: pages[i], sec: s };
  }
  return null;
}

function moreAdd(key, scope, name) {
  var m = moreSection(key);
  if (!m) {
    var arr = secOrder(scopeKey(scope)),
      s = { id: newSecId(arr), k: "devs", hide: false, of: widgetNewId(), pk: key, devs: [] };
    arr.push(s);
    setSecOrder(scopeKey(scope), arr);
    m = { scope: scope, sec: s };
  }
  popupAddTo(m.scope, m.sec.of, name);
}

/* The rows of a settings page about the blocks of one popup. */
function moreRows(box, key, scope, name, redraw) {
  var m = moreSection(key);
  popupList(box, m ? m.scope : scope, m && m.sec, redraw, function () {
    moreAdd(key, scope, name);
  });
}

/* Under a popup's own content. */
function moreBlocks(b, key) {
  var m = moreSection(key);
  if (m && popupItems(m.scope, m.sec.of).length) popupBody(b, m.scope, m.sec.of);
}

registerWidget("popup", {
  title: _T("popup_widget"),
  icon: "apps",
  desc: _T("popup_widget_desc"),
  sizes: [],
  size: "row",
  /* repeated, it is a grid of tiles as wide as the page (decision D-54) */
  wide: function (d) {
    return !!(d.wx && d.wx.rep);
  },
  clean: function (x) {
    var rep = typeof repClean === "function" ? repClean(x.rep) : null;
    return rep ? { rep: rep } : {};
  },
  draw: function (d, x, ed) {
    if (d.wx && d.wx.rep) return repTiles(d, secKey(), ed);
    var scope = secKey(),
      lit = function () {
        return popupItems(scope, d.wid).filter(function (x) {
          return x.id && /^(light|switch|fan|media_player|input_boolean)\./.test(x.id) && isOn(x.id);
        }).length;
      };
    return pill(d.icon || "apps", d.name, {
      on: function () {
        return lit() > 0;
      },
      sub: function () {
        var n = popupItems(scope, d.wid).length,
          on = lit();
        return cntS(n, _T("popup_item"), _T("popup_items")) + (on ? " · " + on + " " + _T("on_3") : "");
      },
      tap: function () {
        showPopup("wpop:" + scope + ":" + d.wid, true);
      },
    });
  },
  settings: popupSettings,
});
