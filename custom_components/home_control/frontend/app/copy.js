"use strict";
/* Copying what is on a page to another place (decision D-63): a device or widget into any section, a whole section onto another page. A copy is
   independent of what it was copied from: every widget in it gets an id of its own (a lights master is named by its id), and a Popup widget takes a
   copy of what is in its popup with it, on the page it goes to. */

/* `x` is already a deep copy; its widgets get new ids, and the sections of its popups are copied from page `fromSk` into `added`, for page `toSk`. */
function copyDev(x, fromSk, toSk, added) {
  if (x.kind !== "widget" || !x.wid) return;
  var old = x.wid;
  x.wid = x.w === "lmaster" ? masterNewId(toSk === "home" ? "home" : toSk.slice(5)) : widgetNewId();
  if (x.w === "lmaster" && x.wx) x.wx.id = x.wid;
  if (x.w !== "popup") return;
  var inside = secOrder(fromSk).filter(function (y) {
    return y.of === old;
  })[0];
  if (!inside) return;
  var copy = JSON.parse(JSON.stringify(inside));
  copy.of = x.wid;
  copy.id = newSecId(secOrder(toSk).concat(added));
  added.push(copy);
  (copy.devs || []).forEach(function (y) {
    copyDev(y, fromSk, toSk, added);
  });
}

/* A copy of device `d` of page `fromSk` at the end of section `sec` of page `toSk`. */
function copyDevTo(d, fromSk, toSk, sec) {
  var c = JSON.parse(JSON.stringify(d)),
    added = [];
  copyDev(c, fromSk, toSk, added);
  (sec.devs = sec.devs || []).push(c);
  if (added.length) setSecOrder(toSk, secOrder(toSk).concat(added));
  uiChanged();
}

/* A copy of section `e` of page `fromSk` at the end of page `toSk`, with its name unchanged. */
function copySecTo(e, fromSk, toSk) {
  var c = JSON.parse(JSON.stringify(e)),
    added = [];
  c.id = newSecId(secOrder(toSk));
  (c.devs || []).forEach(function (x) {
    copyDev(x, fromSk, toSk, added);
  });
  setSecOrder(toSk, secOrder(toSk).concat([c], added));
  uiChanged();
}

/* The pages a section can be copied onto: Home and every room. */
function copyPages() {
  return [["home", TITLES.home || _T("home")]].concat(
    UI.rooms.map(function (r) {
      return [r.id, r.name];
    })
  );
}

/* "Copy to another page" of a section: key is "page:section". */
function secCopyPage(b, key) {
  var p = key.split(":"),
    fromSk = scopeKey(p[0]),
    e = secOrder(fromSk).filter(function (x) {
      return x.id === p[1];
    })[0];
  if (!e) return;
  b.appendChild(mkHint(_T("copy_choose_page")));
  copyPages().forEach(function (pg) {
    b.appendChild(
      pill(pg[0] === "home" ? "home" : (roomById(pg[0]) || {}).icon || "home", pg[1], {
        sub: function () {
          return pg[0] === p[0] ? _T("copy_this_page") : "";
        },
        tap: function () {
          copySecTo(e, fromSk, scopeKey(pg[0]));
          toast(_T("copied_to", { x: pg[1] }));
          popBack();
        },
      })
    );
  });
}

/* "Copy to a section" of a device: key is the device's "list:index". Every section that holds devices, this one included, on every page. */
function devCopyPage(b, key) {
  var p = key.split(":"),
    d = devList(p[0])[+p[1]],
    fromPage = p[0].charAt(0) === "~" ? p[0].split("~")[1] : p[0];
  if (!d) return;
  b.appendChild(mkHint(_T("copy_choose_section")));
  copyPages().forEach(function (pg) {
    var sk = scopeKey(pg[0]),
      secs = secOrder(sk).filter(function (s) {
        return !s.of && (SECTYPES[s.k] || {}).own;
      });
    if (!secs.length) return;
    b.appendChild(sep(pg[1], pg[0] === "home" ? "home" : (roomById(pg[0]) || {}).icon || "home"));
    secs.forEach(function (s) {
      b.appendChild(
        pill(secIcon(s), secName(s), {
          sub: function () {
            return cntS((s.devs || []).length, _T("device_2"), _T("devices"));
          },
          tap: function () {
            copyDevTo(d, scopeKey(fromPage), sk, s);
            toast(_T("copied_to", { x: secName(s) }));
            popBack();
          },
        })
      );
    });
  });
}
