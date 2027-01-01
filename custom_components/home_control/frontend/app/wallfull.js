/* Wall mode's full screen (decision D-84): Home Assistant's own page around the dashboard gets out of the way. Its sidebar goes with Home Assistant's own kiosk switch (the event its apps use), and
   the bar the system or the Home Assistant app draws at the top takes the dashboard's colour, black with the wall screen. That bar itself only the app can take away. Everything is put back when
   full screen ends or the dashboard is left, and what someone else had switched on already is left alone. */

var WALLFULL = { kiosk: false, color: "", was: "", meta: null };

/* Home Assistant's page around the dashboard: { w, root }, or null when there is none (the dashboard opened by itself). */
function wallHost() {
  try {
    var w = window.parent,
      root = w && w !== window ? w.document.querySelector("home-assistant") : null;
    return root && root.hass ? { w: w, root: root } : null;
  } catch (e) {
    return null;
  }
}

function wallKiosk(host, on) {
  host.w.dispatchEvent(new host.w.CustomEvent("hass-kiosk-mode", { detail: { enable: on } }));
}

/* Gives the page's theme colour (what browsers and the Home Assistant apps colour the bar at the top with) another value; "" takes ours away again. */
function wallBar(host, color) {
  var html = host.w.document.documentElement,
    meta = host.w.document.querySelector("meta[name=theme-color]"),
    now = html.style.getPropertyValue("--app-theme-color").trim();
  if (color) {
    if (now === color) return;
    /* the value of the theme, also one that Home Assistant set meanwhile */
    if (now !== WALLFULL.color || !WALLFULL.color) {
      WALLFULL.was = now;
      if (meta && WALLFULL.meta === null) WALLFULL.meta = meta.getAttribute("content") || "";
    }
    html.style.setProperty("--app-theme-color", color);
    if (meta) meta.setAttribute("content", color);
  } else {
    if (!WALLFULL.color) return;
    if (now === WALLFULL.color) {
      if (WALLFULL.was) html.style.setProperty("--app-theme-color", WALLFULL.was);
      else html.style.removeProperty("--app-theme-color");
      if (meta && WALLFULL.meta !== null) meta.setAttribute("content", WALLFULL.meta);
    }
    WALLFULL.meta = null;
  }
  WALLFULL.color = color;
  /* the app reads the colours again when it is told that the theme changed */
  var ext = host.root.hass.auth && host.root.hass.auth.external;
  if (ext && typeof ext.fireMessage === "function") ext.fireMessage({ type: "theme-update" });
}

/* Full screen on with the colour for the bar, or off. Safe to call as often as one likes: only a change does something. */
function wallFull(on, color) {
  if (!on && !WALLFULL.kiosk && !WALLFULL.color) return;
  var host = wallHost();
  if (!host) return;
  if (on && !host.root.hass.kioskMode) {
    wallKiosk(host, true);
    WALLFULL.kiosk = true;
  } else if (!on && WALLFULL.kiosk) {
    wallKiosk(host, false);
    WALLFULL.kiosk = false;
  }
  wallBar(host, on ? color : "");
}
