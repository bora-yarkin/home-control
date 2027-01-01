/* Per-user appearance: theme, accent colour, display size, start page; and keyboard and screen-reader support. */

/* display size, per device */
var LG = false;

function applyLG() {
  document.body.classList.toggle("lg", LG);
}

function initLG() {
  LG = deviceGet("db_large", 0) === 1;
  applyLG();
}

/* ---- per-user appearance ---- */
var PREFS = {
  theme: "dark",
  pinHdr: true,
  sky: true,
  startView: "",
  accH: 174,
  accHex: "",
  tf: "auto",
  /* the header's size on this screen (decision D-63): "auto" is compact on a phone and on a short landscape screen (a wall tablet) */
  hdr: "auto",
  ph2: false,
};

/* The account's wall choices from before wall mode was set per device (decision D-79): wallIdle, wallMode and wallDim as they were saved. They are no longer
   choices of the account; they are only read to give a device its first settings when wall mode is switched on on it (wallSeed), and are kept in what is
   saved so that a later change of appearance does not lose them before then. */
var WALL_OLDPREFS = {};

function mergePrefs(v) {
  if (!v || typeof v !== "object") return;
  if (v.theme === "dark" || v.theme === "light" || v.theme === "auto") PREFS.theme = v.theme;
  ["pinHdr", "sky", "ph2"].forEach(function (k) {
    if (typeof v[k] === "boolean") PREFS[k] = v[k];
  });
  if (typeof v.wallIdle === "number" && v.wallIdle >= 30 && v.wallIdle <= 3600) WALL_OLDPREFS.wallIdle = Math.round(v.wallIdle);
  if (v.wallMode === "clock" || v.wallMode === "photo") WALL_OLDPREFS.wallMode = v.wallMode;
  if (typeof v.wallDim === "boolean") WALL_OLDPREFS.wallDim = v.wallDim;
  if (typeof v.startView === "string" && /^[a-z0-9_-]{0,24}$/.test(v.startView))
    PREFS.startView = v.startView;
  if (v.tf === "auto" || v.tf === "12" || v.tf === "24") PREFS.tf = v.tf;
  if (v.hdr === "auto" || v.hdr === "full" || v.hdr === "compact") PREFS.hdr = v.hdr;
  if (typeof v.accH === "number" && v.accH >= 0 && v.accH < 360) PREFS.accH = Math.round(v.accH);
  if (v.accHex === "" || (typeof v.accHex === "string" && /^#[0-9a-f]{6}$/.test(v.accHex))) PREFS.accHex = v.accHex;
}

/* What is saved of the person's choices: PREFS, with the old wall choices carried along unchanged. */
function prefsSaved() {
  return Object.assign({}, WALL_OLDPREFS, PREFS);
}

function savePrefsLocal() {
  deviceSet("db_prefs", prefsSaved());
}

function themeLight() {
  return (
    PREFS.theme === "light" ||
    (PREFS.theme === "auto" &&
      !!window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: light)").matches)
  );
}

/* One steady accent colour that the user picks. */
function flatAccent() {
  if (PREFS.accHex) return PREFS.accHex;
  var c = hsl2rgb(PREFS.accH, 0.82, themeLight() ? 0.46 : 0.62);
  return "rgb(" + Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]) + ")";
}

function applyTheme() {
  var c = document.body.classList;
  c.toggle("light", themeLight());
  c.toggle("pinhdr", PREFS.pinHdr !== false);
  hdrSize();
  if (typeof hdrSky === "function") hdrSky();
  document.documentElement.style.setProperty("--acc", flatAccent());
}

/* A compact header: one line of title and buttons, the chips in one row that scrolls sideways, no greeting or date. */
function hdrCompact() {
  if (PREFS.hdr === "compact") return true;
  if (PREFS.hdr === "full") return false;
  var w = window.innerWidth,
    h = window.innerHeight;
  return w < 600 || (w > h && h < 820);
}

function hdrSize() {
  document.body.classList.toggle("hcomp", hdrCompact());
}

function initTheme() {
  window.addEventListener("resize", hdrSize);
  try {
    window.matchMedia("(prefers-color-scheme: light)").addEventListener("change", function () {
      if (PREFS.theme === "auto") applyTheme();
    });
  } catch (e) {}
  var device = deviceGet("db_prefs", null);
  mergePrefs(device);
  applyTheme();
  /* This person's choices as saved in Home Assistant (this device's copy is already in). When this device has a copy the page does not wait for them: they are taken over when they arrive.
     With no copy (the first visit) the page waits until they are in, or cannot be read. */
  var saved = HA.data
    .get("user", "dashboard_prefs")
    .then(function (v) {
      if (v) {
        mergePrefs(v);
        applyTheme();
      }
      /* Kept even when Home Assistant has nothing saved, so the next visit knows this device has read them and does not wait. */
      savePrefsLocal();
    })
    .catch(function () {});
  return device ? Promise.resolve() : saved;
}

/* The page the dashboard opens on: the one chosen in Start on, unless the address names a page. Once, when the page is first drawn. */
function startViewApply() {
  var want = PREFS.startView;
  if (VIEW === "home" && want && ORDER.indexOf(want) >= 0) VIEW = want;
}

/* The panel runs in a frame Home Assistant writes itself, which cannot be reloaded on its own (it would come back empty): the page around it is. */
function pageReload() {
  try {
    window.parent.location.reload();
  } catch (e) {
    window.location.reload();
  }
}

/* The dashboard's language for this account ("" follows Home Assistant); it starts again to use it. */
function setLanguage(code) {
  window.HA.data
    .set("user", "home_control_language", code)
    .then(pageReload)
    .catch(function () {
      toast(_T("couldn_t_save_your_appearance_choice"));
    });
}

function setPref(k, v) {
  PREFS[k] = v;
  savePrefsLocal();
  applyTheme();
  var h = H();
  if (h)
    HA.data.set("user", "dashboard_prefs", prefsSaved()).catch(function () {
      toast(_T("couldn_t_save_your_appearance_choice"));
    });
}

function prefPill(icon, name, key, sub) {
  return pill(icon, name, {
    on: function () {
      return !!PREFS[key];
    },
    sub: function () {
      return sub;
    },
    tap: function () {
      setPref(key, !PREFS[key]);
      refresh();
    },
  });
}

/* A dropdown row for the Appearance page; the options are a list or a function that returns one. */
function dropRow(label, opts, cur, pick, icon, fmt) {
  var r = selectTile(
    label,
    typeof opts === "function"
      ? opts
      : function () {
          return opts;
        },
    cur,
    pick,
    icon,
    fmt
  );
  r.classList.add("selrow");
  return r;
}

function appearancePage(b) {
  var box = mk("div"),
    /* this is the settings popup of someone who is not an administrator */
    side = ISADMIN ? null : sidebarRow();
  if (side) {
    side.refresh();
    b.appendChild(side);
  }
  b.appendChild(box);
  function draw() {
    box.appendChild(
      dropRow(
        _T("look"),
        ["dark", "light", "auto"],
        function () {
          return PREFS.theme;
        },
        function (v) {
          setPref("theme", v);
          redrawBox(box, draw);
        },
        "palette",
        function (v) {
          return { dark: _T("dark"), light: _T("light"), auto: _T("auto") }[v];
        }
      )
    );
    box.appendChild(
      dropRow(
        _T("language"),
        ["auto"].concat(Object.keys(window.HC_LANGUAGES || { en: 1 })),
        function () {
          return window.HC_LANG_CHOSEN || "auto";
        },
        function (v) {
          setLanguage(v === "auto" ? "" : v);
        },
        "info",
        function (v) {
          return v === "auto" ? _T("language_auto") : (window.HC_LANGUAGES || {})[v] || v;
        }
      )
    );
    box.appendChild(
      colorButton(
        _T("accent_colour"),
        function () {
          return PREFS.accHex || "";
        },
        function (c) {
          setPref("accHex", c);
        }
      )
    );
    box.appendChild(
      pill("expand", _T("larger_display"), {
        on: function () {
          return LG;
        },
        sub: function () {
          return _T("bigger_text_and_controls_on_this_dev");
        },
        tap: function () {
          LG = !LG;
          deviceSet("db_large", LG ? 1 : 0);
          applyLG();
          refresh();
        },
      })
    );
    box.appendChild(
      dropRow(
        _T("start_on"),
        function () {
          return ORDER.slice();
        },
        function () {
          return PREFS.startView || "home";
        },
        function (v) {
          setPref("startView", v === "home" ? "" : v);
          redrawBox(box, draw);
        },
        "home",
        function (v) {
          return TITLES[v] || v;
        }
      )
    );
    box.appendChild(
      dropRow(
        _T("clock"),
        ["auto", "12", "24"],
        function () {
          return PREFS.tf;
        },
        function (v) {
          setPref("tf", v);
          clock();
          redrawBox(box, draw);
        },
        "clock",
        function (v) {
          return { auto: _T("like_home_assistant"), 12: _T("12_hours"), 24: _T("24_hours") }[v];
        }
      )
    );
    box.appendChild(
      dropRow(
        _T("hdr_size"),
        ["auto", "full", "compact"],
        function () {
          return PREFS.hdr;
        },
        function (v) {
          setPref("hdr", v);
          hdrSize();
          redrawBox(box, draw);
        },
        "tune",
        function (v) {
          return { auto: _T("hdr_size_auto"), full: _T("hdr_size_full"), compact: _T("hdr_size_compact") }[v];
        }
      )
    );
    box.appendChild(
      prefPill("pin", _T("pinned_header"), "pinHdr", _T("keeps_the_header_in_view_while_you_scr"))
    );
    box.appendChild(prefPill("apps", _T("ph2_name"), "ph2", _T("ph2_sub")));
    box.appendChild(
      prefPill("bright", _T("weather_sky"), "sky", _T("the_header_shows_the_sky_over_the_hou"))
    );
  }
  redrawBox(box, draw);
}

/* ---- keyboard and screen-reader support ---- */
/* Keyboard use always works: every control can be reached with Tab and pressed with Enter or Space, and has a spoken label. Tab stays inside an open sheet. */
function sheetTrap(e) {
  var sh = SHEET && SHEET.sh;
  if (!sh) return;
  var f = [].slice
    .call(sh.querySelectorAll('[tabindex="0"],input,textarea,select,button'))
    .filter(function (x) {
      return x.offsetParent && !x.disabled;
    });
  if (!f.length) return;
  var i = f.indexOf(document.activeElement);
  if (e.shiftKey ? i <= 0 : i === f.length - 1 || i < 0) {
    e.preventDefault();
    f[e.shiftKey ? f.length - 1 : 0].focus();
  }
}

function a11yScan() {
  var n = document.querySelectorAll(".pill:not(.static),.tile,.rnd,.rbtn,.qa,.di,.sel,.room,.opt");
  for (var i = 0; i < n.length; i++) {
    var e = n[i];
    if (!e.hasAttribute("tabindex")) {
      e.setAttribute("tabindex", "0");
      e.setAttribute("role", "button");
    }
    var nm = e.querySelector(".nm"),
      sb = e.querySelector(".sb"),
      lb = nm
        ? nm.textContent.trim() + (sb && sb.textContent.trim() ? ". " + sb.textContent.trim() : "")
        : e.getAttribute("aria-label") || e.textContent.trim();
    if (lb && e.getAttribute("aria-label") !== lb.slice(0, 120))
      e.setAttribute("aria-label", lb.slice(0, 120));
  }
}
