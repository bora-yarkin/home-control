/* What the pages of the Hue dashboard panel share with Home Control's Hue Plus menu: small helpers (round buttons, switches, zoom), the icons only this plugin draws, the scenes the bridge has (colours, speed,
 auto-play) and a scene's settings page. The panel draws these pages in the Hue app's way and Home Control in its own theme (huecss.js and hueappcss.js style them); the pages are the same. */

/* Icons Home Control's set does not have (the panel's own table has them too: see HOST_ICONS in shell.js). */
var HP_EXTRA_ICONS = {
  /* sensors and the icons of rooms (the panel's table has the same ones) */
  contact: "<rect x='6' y='3' width='7' height='18' rx='1.5'/><circle cx='9.5' cy='8' r='1.6'/><rect x='15.5' y='3' width='3.5' height='6' rx='1'/>",
  kitchen: "<path d='M5 10h14v6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z'/><path d='M3 10h18M9 7c0-1.5 1-1.5 1-3M14 7c0-1.5 1-1.5 1-3'/>",
  dining: "<path d='M7 3v18M5 3v5a2 2 0 0 0 4 0V3M17 3c-2 0-3 3-3 6s1 4 3 4v8'/>",
  door: "<path d='M6 21V3h12v18'/><path d='M4 21h16'/><circle cx='14.5' cy='12' r='.9'/>",
  stairs: "<path d='M4 20h4v-4h4v-4h4V8h4'/>",
  tree: "<path d='M12 3l6 8h-3l4 5H5l4-5H6z'/><path d='M12 16v5'/>",
  car: "<path d='M4 16v-4l2-5h12l2 5v4z'/><path d='M4 12h16'/><circle cx='8' cy='17' r='1.6'/><circle cx='16' cy='17' r='1.6'/>",
  closet: "<rect x='5' y='3' width='14' height='18' rx='1'/><path d='M12 3v18M10 11v2M14 11v2'/>",
  computer: "<rect x='3' y='5' width='18' height='11' rx='1.5'/><path d='M9 20h6M12 16v4'/>",
  headphones: "<path d='M4 15v-3a8 8 0 0 1 16 0v3'/><rect x='3' y='14' width='4.5' height='7' rx='1.6'/><rect x='16.5' y='14' width='4.5' height='7' rx='1.6'/>",
  switch: "<rect x='7' y='2.5' width='10' height='19' rx='2.4'/><path d='M10 6.5h4M10 10h4M10 13.5h4M10 17h4'/>",
  shuffle: "<path d='M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5'/>",
  sunrise: "<path d='M12 4V2M4.9 7.9 3.5 6.5M19.1 7.9l1.4-1.4M2 17h3M19 17h3M7 17a5 5 0 0 1 10 0M3 21h18'/>",
  /* the buttons of a dimmer as the Hue app draws them: the Hue wordmark, a sun with rays to brighten and one with dots to dim */
  hue: "<g transform='scale(.030769) translate(-128 -109)' fill='currentColor' stroke='none'><path d='" + (typeof HUE_LOGO_PATH === "string" ? HUE_LOGO_PATH : "") + "'/></g>",
  btnbright: "<circle cx='12' cy='12' r='4.5' fill='currentColor' stroke='none'/><path d='M12 1.5v3.5M12 19v3.5M1.5 12H5M19 12h3.5M4.6 4.6l2.5 2.5M16.9 16.9l2.5 2.5M19.4 4.6l-2.5 2.5M7.1 16.9l-2.5 2.5'/>",
  btndim: "<circle cx='12' cy='12' r='4.5' fill='currentColor' stroke='none'/><path stroke-width='2.4' stroke-linecap='round' d='M12 3.5h.01M12 20.5h.01M3.5 12h.01M20.5 12h.01M6 6h.01M18 18h.01M18 6h.01M6 18h.01'/>",
  /* solid icons, as the Hue app draws them (they start with <!--f-->: drawn filled, svg.fl): the light types, the rooms, the controls */
  i_bar: "<!--f--><g transform='rotate(-20 12 12)'><path fill-rule='evenodd' d='M4.2 8.3h15.6a2.7 2.7 0 0 1 2.7 2.7v2a2.7 2.7 0 0 1-2.7 2.7H4.2A2.7 2.7 0 0 1 1.5 13v-2a2.7 2.7 0 0 1 2.7-2.7zM6.2 10.3h11.6v3.4H6.2z'/><rect x='1.5' y='8.3' width='4.2' height='7.4' rx='2' opacity='.55'/></g>",
  i_pendant: "<!--f--><rect x='11.2' y='2' width='1.6' height='5' rx='.8'/><path fill-rule='evenodd' d='M2.5 12.4C2.5 10.4 6.8 8.8 12 8.8s9.5 1.6 9.5 3.6v2.4c0 2-4.3 3.6-9.5 3.6s-9.5-1.6-9.5-3.6zM5.3 12.5c0 1 3 1.9 6.7 1.9s6.7-.9 6.7-1.9S15.7 10.6 12 10.6s-6.7.9-6.7 1.9z'/>",
  i_ceiling: "<!--f--><path d='M2.5 12.5a9.5 7.5 0 0 1 19 0z'/><rect x='2.5' y='13.8' width='19' height='2.4' rx='1.2'/>",
  i_strip: "<!--f--><path fill-rule='evenodd' d='M4 6.8h16a2.2 2.2 0 0 1 2.2 2.2v6a2.2 2.2 0 0 1-2.2 2.2H4A2.2 2.2 0 0 1 1.8 15V9A2.2 2.2 0 0 1 4 6.8zM4.2 9.2v5.6h15.6V9.2z'/><rect x='6' y='10.9' width='2.2' height='2.2' rx='.7'/><rect x='9.9' y='10.9' width='2.2' height='2.2' rx='.7'/><rect x='13.8' y='10.9' width='2.2' height='2.2' rx='.7'/>",
  i_tube: "<!--f--><path fill-rule='evenodd' d='M6 7.5h12a4.5 4.5 0 0 1 0 9H6a4.5 4.5 0 0 1 0-9zM6 9.8a2.2 2.2 0 0 0 0 4.4h12a2.2 2.2 0 0 0 0-4.4z'/>",
  i_iris: "<!--f--><path d='M3.6 12.6 14.6 4.8a8.6 8.6 0 0 1 4.6 11.4z'/><rect x='9' y='18.4' width='7.6' height='2.4' rx='1.2'/>",
  i_desk: "<!--f--><path d='M13.6 3.2l6.8 3.4-2.9 5.8-6.8-3.4z'/><path style='fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round' d='M8.5 19.6l3.2-6.6M8.5 19.6 6.6 13.8'/><rect x='4.5' y='19.2' width='9' height='2.4' rx='1.2'/>",
  i_floor: "<!--f--><path d='M7.3 2.5h9.4l-1.7 6.8H9z'/><rect x='11.1' y='9.3' width='1.8' height='10.2' rx='.9'/><rect x='7.3' y='19' width='9.4' height='2.5' rx='1.25'/>",
  i_table: "<!--f--><path d='M8.2 3.5h7.6l2 7.5H6.2z'/><rect x='11.1' y='11' width='1.8' height='6.5' rx='.9'/><rect x='7.5' y='17' width='9' height='2.5' rx='1.25'/>",
  i_bulb: "<!--f--><path d='M12 2.4a6.6 6.6 0 0 0-3.7 12.1V17h7.4v-2.5A6.6 6.6 0 0 0 12 2.4z'/><rect x='8.8' y='18.2' width='6.4' height='2.2' rx='1.1'/><rect x='10' y='21' width='4' height='1.4' rx='.7'/>",
  bed: "<!--f--><rect x='4.6' y='3.4' width='6.2' height='3.8' rx='1.2'/><rect x='13.2' y='3.4' width='6.2' height='3.8' rx='1.2'/><path d='M3.5 8.6h17A1.5 1.5 0 0 1 22 10.1V16H2v-5.9a1.5 1.5 0 0 1 1.5-1.5z'/><rect x='3.2' y='17.2' width='3.2' height='3.4' rx='1.2'/><rect x='17.6' y='17.2' width='3.2' height='3.4' rx='1.2'/>",
  bath: "<!--f--><path style='fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round' d='M5.5 12V6.2a3 3 0 0 1 5.6-1.5'/><path d='M8.6 3.2l4.6 2.2-1.4 2.8-4.6-2.2z'/><path d='M2 12.6h20v1.6a5.4 5.4 0 0 1-5.4 5.4H7.4A5.4 5.4 0 0 1 2 14.2z'/><rect x='4.6' y='19.4' width='2.6' height='2.2' rx='1'/><rect x='16.8' y='19.4' width='2.6' height='2.2' rx='1'/>",
  sofa: "<!--f--><path d='M5 9.5A2.5 2.5 0 0 1 7.5 7h9A2.5 2.5 0 0 1 19 9.5V12H5z'/><path d='M2 12.4a1.9 1.9 0 0 1 3.8 0V13h12.4v-.6a1.9 1.9 0 0 1 3.8 0V18H2z'/><rect x='4' y='18.6' width='2.2' height='2' rx='1'/><rect x='17.8' y='18.6' width='2.2' height='2' rx='1'/>",
  home: "<!--f--><path d='M12 2.8 1.8 11.2h2.9V20h5.4v-5.6h3.8V20h5.4v-8.8h2.9z'/>",
  closet: "<!--f--><path fill-rule='evenodd' d='M5 3h14a1.2 1.2 0 0 1 1.2 1.2v15.6A1.2 1.2 0 0 1 19 21H5a1.2 1.2 0 0 1-1.2-1.2V4.2A1.2 1.2 0 0 1 5 3zm6 2.2H5.8v13.6H11zm2 0v13.6h5.2V5.2z'/><rect x='9' y='10.4' width='1.4' height='3.2' rx='.7'/><rect x='13.6' y='10.4' width='1.4' height='3.2' rx='.7'/><rect x='6' y='21.2' width='2' height='1.6' rx='.6'/><rect x='16' y='21.2' width='2' height='1.6' rx='.6'/>",
  contact: "<!--f--><path fill-rule='evenodd' d='M7.2 3h2.6A2.2 2.2 0 0 1 12 5.2v13.6A2.2 2.2 0 0 1 9.8 21H7.2A2.2 2.2 0 0 1 5 18.8V5.2A2.2 2.2 0 0 1 7.2 3zM8.5 7.1a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4z'/><rect x='14' y='3' width='4.2' height='6.2' rx='1.6'/>",
  switch: "<!--f--><path fill-rule='evenodd' d='M9.2 2.5h5.6A2.7 2.7 0 0 1 17.5 5.2v13.6a2.7 2.7 0 0 1-2.7 2.7H9.2a2.7 2.7 0 0 1-2.7-2.7V5.2A2.7 2.7 0 0 1 9.2 2.5zM8.7 4.7v14.6h6.6V4.7z'/><rect x='9.6' y='6.2' width='4.8' height='1.5' rx='.7'/><rect x='9.6' y='9.2' width='4.8' height='1.5' rx='.7'/><rect x='9.6' y='12.2' width='4.8' height='1.5' rx='.7'/><rect x='9.6' y='15.2' width='4.8' height='1.5' rx='.7'/>",
  s_devices: "<!--f--><path d='M3.6 3.6A2.4 2.4 0 0 1 6 1.6h3a2.4 2.4 0 0 1 2.4 2L10.2 12H4.8z'/><rect x='4.6' y='13.2' width='6' height='2' rx='1'/><path fill-rule='evenodd' d='M14.2 11.2h5.6a2.2 2.2 0 0 1 2.2 2.2v5.4a2.2 2.2 0 0 1-2.2 2.2h-5.6A2.2 2.2 0 0 1 12 18.8v-5.4a2.2 2.2 0 0 1 2.2-2.2zM17 14a1.7 1.7 0 1 0 0 3.4A1.7 1.7 0 0 0 17 14z'/>",
  s_bridge: "<!--f--><path fill-rule='evenodd' d='M6.5 2.5h11A4 4 0 0 1 21.5 6.5v11a4 4 0 0 1-4 4h-11A4 4 0 0 1 2.5 17.5v-11A4 4 0 0 1 6.5 2.5zM12 9.3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM9.4 5.2a1 1 0 1 0 0 2 1 1 0 0 0 0-2zM14.6 5.2a1 1 0 1 0 0 2 1 1 0 0 0 0-2z'/><circle cx='12' cy='13.3' r='1.7'/>",
  s_motion: "<!--f--><path style='fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round' d='M3.4 10.2a9.4 9.4 0 0 1 17.2 0M6.5 12.2a5.9 5.9 0 0 1 11 0'/><path d='M9.3 11.6h5.4l-.7 3.1a2 2 0 0 1-.9 1.3V18h-2.2v-2a2 2 0 0 1-.9-1.3z'/><rect x='10' y='18.8' width='4' height='1.8' rx='.9'/>",
  s_sync: "<!--f--><path style='fill:none;stroke:currentColor;stroke-width:2.8;stroke-linecap:round' d='M19.3 7.6A8.7 8.7 0 1 0 20.7 13'/><circle cx='12' cy='12' r='3.6'/>",
  s_smart: "<!--f--><path d='M12 2.2 2.5 9.4V21h19V9.4z'/><path style='fill:none;stroke:#25262a;stroke-width:1.8;stroke-linecap:round' d='M7.4 13.6a6.6 6.6 0 0 1 9.2 0M9.4 16a3.8 3.8 0 0 1 5.2 0'/><circle cx='12' cy='18.2' r='1.1' fill='#25262a'/>",
  s_update: "<!--f--><path style='fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round' d='M20.4 11.6a8.4 8.4 0 1 1-3.1-6.3'/><path d='M2.4 13.2l1.4-5.6 4.8 3.4z'/>",
  s_puzzle: "<!--f--><path d='M9.6 3.4a2.4 2.4 0 0 1 4.8 0V5H19v4.4h-1.4a2.4 2.4 0 1 0 0 4.8H19V19h-4.4v-1.4a2.4 2.4 0 1 0-4.8 0V19H5v-4.6h1.4a2.4 2.4 0 1 0 0-4.8H5V5h4.6z'/>",
  i_huebulb: "<!--f--><path d='M8.2 2h7.6a1 1 0 0 1 1 1.1L15.9 12.4H8.1L7.2 3.1A1 1 0 0 1 8.2 2z'/><rect x='8.6' y='13.4' width='6.8' height='2.2' rx='1.1'/><path d='M9.4 16.8h5.2l-.5 2.6a2.1 2.1 0 0 1-2.1 1.7 2.1 2.1 0 0 1-2.1-1.7z'/>",
  headphones: "<!--f--><path style='fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round' d='M4 15v-3a8 8 0 0 1 16 0v3'/><rect x='2.6' y='13.4' width='5' height='8' rx='2'/><rect x='16.4' y='13.4' width='5' height='8' rx='2'/>",
  lamp: "<!--f--><path d='M8.2 3.5h7.6l2 7.5H6.2z'/><rect x='11.1' y='11' width='1.8' height='6.5' rx='.9'/><rect x='7.5' y='17' width='9' height='2.5' rx='1.25'/>",
  i_palette: "<!--f--><path d='M12 2.5a9.5 9.5 0 1 0 0 19c1.5 0 2.3-1 2-2.1-.3-1 .2-1.9 1.4-1.9H18a3.5 3.5 0 0 0 3.5-3.5C21.5 6.5 17.3 2.5 12 2.5z'/><circle cx='7.4' cy='11.2' r='1.5' fill='#101114'/><circle cx='9.4' cy='6.9' r='1.5' fill='#101114'/><circle cx='14.6' cy='6.5' r='1.5' fill='#101114'/><circle cx='18' cy='10.2' r='1.5' fill='#101114'/>",
  i_bolt: "<!--f--><path d='M13.8 1.8 4.6 13.4h6.2L9.6 22.2l9.8-12.6h-6.4z'/>",
  i_off: "<!--f--><path style='fill:none;stroke:currentColor;stroke-width:2.8' d='M12 3.6a8.4 8.4 0 1 0 0 16.8 8.4 8.4 0 0 0 0-16.8z'/><circle cx='12' cy='12' r='2.1'/>",
  i_minus: "<!--f--><rect x='4' y='9.6' width='16' height='4.8' rx='2.4'/>",
  i_sunrise: "<!--f--><path d='M5 17a7 7 0 0 1 14 0z'/><path style='fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round' d='M12 3v2.6M4.4 6.8l1.8 1.8M19.6 6.8l-1.8 1.8M2.5 13.2H5M19 13.2h2.5'/><rect x='3' y='18.6' width='18' height='2.3' rx='1.15'/>",
  i_pencil: "<!--f--><path d='M3.5 20.5l1.1-5L15.2 4.9l4 4L8.6 19.4zM16.6 3.5l1.2-1.2a1.6 1.6 0 0 1 2.3 0l1.6 1.6a1.6 1.6 0 0 1 0 2.3l-1.2 1.2z'/>",
  i_tick: "<!--f--><path d='M9.3 18.3 4.2 13.2 2.4 15l6.9 6.9L21.6 9.6 19.8 7.8z'/>",
  i_cam: "<!--f--><path fill-rule='evenodd' d='M8.6 3.5 7.3 5.5H4.5A2.5 2.5 0 0 0 2 8v9.5A2.5 2.5 0 0 0 4.5 20h15a2.5 2.5 0 0 0 2.5-2.5V8a2.5 2.5 0 0 0-2.5-2.5h-2.8l-1.3-2zM12 8.3a4.3 4.3 0 1 1 0 8.6 4.3 4.3 0 0 1 0-8.6z'/>",
  i_sunclock: "<!--f--><path d='M9.2 2h1.6v2.8H9.2zM2 10.2h2.8v1.6H2zM4.1 4.9 5.2 3.8l2 2-1.1 1.1zM15.3 3.8l1.1 1.1-2 2-1.1-1.1zM4.1 17.1l2-2 1.1 1.1-2 2z'/><path d='M10 6.5a4.2 4.2 0 0 0-1 8.3A6.6 6.6 0 0 1 14 7.4 4.2 4.2 0 0 0 10 6.5z'/><path fill-rule='evenodd' d='M16.5 10.5a5.6 5.6 0 1 0 0 11.2 5.6 5.6 0 0 0 0-11.2zM15.7 13h1.6v3.2l2 1.2-.8 1.3-2.8-1.7z'/>",
  i_swap: "<!--f--><path d='M4 8.3h12.3V5.4l5 4.4-5 4.4v-2.9H4zM20 15.7H7.7v-2.9l-5 4.4 5 4.4v-2.9H20z'/>",
  i_clock: "<!--f--><path fill-rule='evenodd' d='M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zM10.9 6.4h2.2v5.1l3.3 2-1.1 1.8-4.4-2.6z'/>",
  i_moon: "<!--f--><path d='M20.6 14.6A9 9 0 1 1 9.4 3.4a7.2 7.2 0 0 0 11.2 11.2z'/>",
};

/* How much the browser has zoomed the page, when it reports what it measures (a rectangle, a pointer's place) in zoomed units while a style's px is not zoomed (Safari's page zoom): a measured length
 becomes a style's px by dividing by this. It is 1 where the two agree. */
function hpZoom() {
  var styled = parseFloat(getComputedStyle(document.body).width);
  return styled ? document.body.getBoundingClientRect().width / styled || 1 : 1;
}

/* A round button of the page's top: an icon, a label for the screen reader, and what it does. */
function hpRound(icon, label, fn) {
  var b = mk("button", "rbt", svg(icon));
  b.type = "button";
  b.setAttribute("aria-label", label);
  b.addEventListener("click", fn);
  return b;
}

function hpActive(el, open) {
  el.tabIndex = 0;
  el.setAttribute("role", "button");
  el.addEventListener("click", open);
  el.addEventListener("keydown", function (e) {
    if ((e.key === "Enter" || e.key === " ") && e.target === el) {
      e.preventDefault();
      open();
    }
  });
}

function hpToggle(label, get, set) {
  var t = mk("button", "tg", "<i></i>");
  t.type = "button";
  t.setAttribute("role", "switch");
  t.setAttribute("aria-label", label);
  t.addEventListener("click", function (e) {
    e.stopPropagation();
    set();
  });
  t.refresh = function () {
    var on = get();
    t.classList.toggle("on", on);
    t.setAttribute("aria-checked", on ? "true" : "false");
  };
  reg(t.refresh);
  return t;
}

/* The scenes of each bridge, as get_resources lists them (their colours, speed and auto-play), by the bridge's own id. */
var HPSC = { byId: {}, loaded: false, waiting: [] };

function hpSceneData(then) {
  if (HPSC.loaded) return then();
  HPSC.waiting.push(then);
  if (HPSC.waiting.length > 1) return;
  hmReady().then(
    function () {
      (HM.scenes || []).forEach(function (s) {
        HPSC.byId[s.id] = s;
      });
      HPSC.loaded = true;
      HPSC.waiting.splice(0).forEach(function (fn) {
        fn();
      });
    },
    function () {
      HPSC.waiting.splice(0);
    }
  );
}

function hpSceneInfo(sid) {
  return HPSC.byId[hueSceneUid(sid)] || {};
}

function hpIsDynamic(sid) {
  return A(sid).is_dynamic !== false;
}

function hpColourCss(c) {
  if (c.xy) return cssRgb(liveXyRgb(c.xy[0], c.xy[1]));
  if (c.mirek) return cssRgb(kelvinRgb(Math.round(1000000 / c.mirek)));
  return "#f9d27a";
}

/* The round tile of a scene: its colours as a disc. */
function hpDisc(sid) {
  var d = mk("span", "disc");
  function paint() {
    var cols = (hpSceneInfo(sid).colours || []).map(hpColourCss);
    d.style.background = !cols.length ? "#f9d27a" : cols.length === 1 ? cols[0] : "conic-gradient(" + cols.concat(cols[0]).join(",") + ")";
  }
  paint();
  hpSceneData(paint);
  return d;
}

function hpSpeedWord(step) {
  return step <= 3 ? _T("app_slow") : step <= 7 ? _T("app_medium") : _T("app_fast");
}

var HPSCN = {};

function hpScenePage(body, key) {
  var sid = String(key).split("~")[0],
    room = String(key).split("~")[1] || "",
    P = HUESCENES;
  if (!H().states[sid]) {
    body.appendChild(mk("div", "empty")).textContent = _T("nothing_found");
    return;
  }
  hmBox(body);
  var root = hpRoot(body);
  root.classList.add("scenepg");
  var cols = (hpSceneInfo(sid).colours || []).map(hpColourCss);
  root.style.setProperty("--sc1", cols[0] || "#8a7a4a");
  root.style.setProperty("--sc2", cols[1] || cols[0] || "#2a2a2c");
  root.style.setProperty("--sc3", cols[2] || cols[1] || cols[0] || "#2a2a2c");
  /* "Colors" and "Reset scene" show at once, as in the app: the bridge gives the colours to the lights without changing the scene; SAVE keeps what is shown, leaving puts the scene back. */
  function recolour(mode) {
    return serviceResponse("hue_plus", "preview_scene_colors", { scene: hueSceneUid(sid), mode: mode }).then(
      function (res) {
        draft.actions = res.actions;
        draft.changed = true;
        refresh();
      },
      function () {
        toast(_T("hm_the_bridge_did_not_accept_this"));
      }
    );
  }
  /* What is changed on this page is kept until SAVE, also while a page opened from it (the speed) is shown and this one is drawn again. */
  var dyn = hpIsDynamic(sid),
    draft = HPSCN[sid] || (HPSCN[sid] = {});
  var panel = !!window.HueHost,
    canEdit = isAdmin() && hueplus.has(H(), "update_scene");
  if (panel) {
    var head = mk("div", "schead", "<span class='big'></span><div class='nm'></div>");
    head.querySelector(".big").appendChild(hpDisc(sid));
    head.querySelector(".nm").textContent = A(sid).name || sid;
    if (canEdit)
      head.appendChild(
        hpRound("edit", _T("hn_rename"), function () {
          hueSceneRename(sid);
        })
      );
    body.appendChild(head);
  } else
    body.appendChild(
      hmGroup([
        hmRow({
          ldisc: cols[0] || "#8a7a4a",
          title: A(sid).name || sid,
          sub: canEdit ? _T("hn_rename") : "",
          tap: canEdit
            ? function () {
                hueSceneRename(sid);
              }
            : null,
        }),
      ])
    );
  var briRow = (
      sliderRow({
        icon: "bright",
        name: _T("app_scene_brightness"),
        min: 1,
        max: 100,
        step: 1,
        get: function () {
          var g = P.group(H(), sid);
          return g && V_(g) === "on" ? Math.max(1, Math.round((A(g).brightness || 0) / 2.55)) : hueSceneSet(sid).bri;
        },
        fmt: function (v) {
          return v + "%";
        },
        on: function () {
          return P.active(H(), sid);
        },
        live: function (v) {
          var g = P.group(H(), sid);
          if (g && P.active(H(), sid)) hueSceneDim(sid, v, false);
        },
        commit: function (v) {
          hueSceneSave(sid, { bri: v });
          var g = P.group(H(), sid);
          if (g && P.active(H(), sid)) hueSceneDim(sid, v, true);
        },
      })
  );
  if (panel) body.appendChild(hmGroup([briRow]));
  if (dyn)
    hmLoad(body, ["scenes"], function (box, r) {
      var s = (r.scenes || []).filter(function (x) {
        return x.id === hueSceneUid(sid);
      })[0];
      if (!s) return;
      if (!draft.read) {
        draft.read = true;
        draft.saved = typeof s.speed === "number" ? s.speed : 0.5;
        draft.speed = draft.saved;
        draft.auto = !!s.auto_dynamic;
      }
      box.appendChild(hmLabel(_T("app_dynamic_scene")));
      box.appendChild(
        hmGroup([
          panel
            ? hmRow({
                title: _T("app_dynamic_speed"),
                val: function () {
                  var step = P.speedToStep(Math.round(draft.speed * 100));
                  return step + " - " + hpSpeedWord(step);
                },
                tap: "app-speed:" + sid,
              })
            : null,
          hmRow({
            title: _T("app_auto_play"),
            sub: _T("app_auto_play_sub"),
            toggle: {
              get: function () {
                return draft.auto;
              },
              set: function () {
                draft.auto = !draft.auto;
                draft.changed = true;
                refresh();
              },
            },
          }),
        ])
      );
      guardUnsaved({
        dirty: function () {
          return !!draft.changed;
        },
        discard: function () {
          /* the lights show colours the scene does not have: it is shown again as it is kept */
          if (draft.actions && P.active(H(), sid)) hueSceneStart(sid, true);
          else if (draft.actions) call("scene", "turn_on", { entity_id: sid });
          delete HPSCN[sid];
        },
        save: function (leave) {
          var change = { scene: hueSceneUid(sid), speed: draft.speed, auto_dynamic: draft.auto };
          if (draft.actions) change.actions = draft.actions;
          return hpCall("hue_plus", "update_scene", change).then(
            function () {
              delete HPSCN[sid];
              HPSC.loaded = false;
              HPSC.byId = {};
              hpSceneData(function () {});
              leave();
              return true;
            },
            function () {
              toast(_T("hn_couldn_t_save_the_scene"));
              return false;
            }
          );
        },
      });
    });
  var lights = hpSceneLights(sid);
  if (!panel) {
    /* Home Control: the scene's own popup has playing, brightness and speed; this page has what changes the scene. */
    if (canEdit) {
      /* The editor opens only after the bridge is read and the scene is shown on its lights: the row says so meanwhile, and a second tap does nothing. */
      var opening = false,
        busy = function (on) {
          opening = on;
          look.classList.toggle("busy", on);
          look.setAttribute("aria-busy", on ? "true" : "false");
          look.refresh();
        },
        look = hmRow({
          icon: "palette",
          title: _T("app_scene_look"),
          sub: function () {
            return _T(opening ? "app_scene_look_opening" : "app_scene_look_sub");
          },
          tap: function () {
            if (opening) return;
            busy(true);
            var done = function () {
              busy(false);
            };
            hueSceneEdit(sid).then(done, done);
          },
        }),
        rows = [look];
      look.refresh();
      body.appendChild(hmGroup(rows));
    }
  } else if (lights.length || canEdit) {
    /* The Lights title has the Colors button of a moving scene: it gives the scene's colours out to the lights again, in another order (kept until SAVE). */
    var bar = mk("div", "lbrow lightsbar");
    var title = mk("div", "lbtitle");
    title.textContent = _T("lights");
    bar.appendChild(title);
    if (dyn && hueplus.has(H(), "preview_scene_colors")) {
      var shuffle = mk("button", "colorsbtn", svg("shuffle") + "<span></span>");
      shuffle.type = "button";
      shuffle.querySelector("span").textContent = _T("app_colors");
      shuffle.addEventListener("click", function () {
        recolour("shuffle");
      });
      bar.appendChild(shuffle);
    }
    if (canEdit)
      bar.appendChild(
        hpRound("edit", _T("hn_scene_lights"), function () {
          showPopup("hue-scene-lights:" + sid, true);
        })
      );
    body.appendChild(bar);
    var tiles = mk("div", "ltiles");
    lights.forEach(function (lid) {
      var tile = hpSceneTile(lid, room);
      /* a zone can have lights of several rooms, and two of them can be named alike: the tile says the room too */
      if (room && A(room).hue_type === "zone") tile.querySelector("b").textContent = hpEntityLabel(lid);
      tiles.appendChild(tile);
    });
    body.appendChild(tiles);
  }
  var tail = [];
  /* Reset scene: the palette is given out to the lights in its own order and at its own brightness again (kept until SAVE). */
  if (dyn && hueplus.has(H(), "update_scene")) {
    var reset = panel ? mk("button", "resetbtn") : null;
    var doReset = function () {
      recolour("reset");
    };
    if (panel) {
      reset.type = "button";
      reset.textContent = _T("app_reset_scene");
      reset.addEventListener("click", doReset);
      body.appendChild(reset);
    } else tail.push(hmRow({ icon: "palette", title: _T("app_reset_scene"), tap: doReset }));
  }
  if (isAdmin() && hueplus.has(H(), "delete_scene")) {
    var doDelete = function () {
      confirmDlg(_T("hn_delete_scene") + ": " + (A(sid).name || sid) + "?", function () {
        hueSceneRemove(sid).then(function () {
          delete HPSCN[sid];
          popBack();
        });
      });
    };
    if (panel) {
      var del = mk("button", "deletebtn");
      del.type = "button";
      del.textContent = _T("hn_delete_scene");
      del.addEventListener("click", doDelete);
      body.appendChild(del);
    } else tail.push(hmRow({ icon: "trash", title: _T("hn_delete_scene"), danger: true, tap: doDelete }));
  }
  if (tail.length) body.appendChild(hmGroup(tail));
}

/* The speed of a moving scene: a short sheet with the twelve steps of the app (kept on the scene's page until SAVE). */
function hpSpeedPage(body, sid) {
  hmBox(body);
  var st = HPSCN[sid],
    P = HUESCENES;
  if (!st || !st.read) {
    body.appendChild(hmCallout(_T("nothing_found")));
    return;
  }
  hpRoot(body).classList.add("shortpg");
  var box = mk("div", "spsheet"),
    cap = mk("span", "spcap"),
    val = mk("b", "spval"),
    track = mk("div", "sptrack", "<div class='spfill'></div><div class='spthumb'></div>"),
    ticks = mk("div", "spticks");
  cap.textContent = _T("app_speed").toUpperCase();
  for (var n = 1; n <= P.speedSteps; n++) ticks.appendChild(mk("i")).textContent = String(n);
  var note = mk("div", "pintro");
  note.textContent = _T("app_speed_text");
  box.appendChild(cap);
  box.appendChild(val);
  box.appendChild(track);
  box.appendChild(ticks);
  body.appendChild(box);
  body.appendChild(note);
  var thumb = track.querySelector(".spthumb"),
    fill = track.querySelector(".spfill");
  function step() {
    return P.speedToStep(Math.round(st.speed * 100));
  }
  function paint() {
    var at = (step() - 1) / (P.speedSteps - 1);
    thumb.style.left = at * 100 + "%";
    fill.style.width = at * 100 + "%";
    val.textContent = step() + " - " + hpSpeedWord(step()) + (step() === P.speedToStep(Math.round(st.saved * 100)) ? " " + _T("app_default_in_brackets") : "");
  }
  function from(e) {
    var r = track.getBoundingClientRect(),
      at = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
      next = 1 + Math.round(at * (P.speedSteps - 1));
    st.speed = P.stepToSpeed(next) / 100;
    st.changed = true;
    paint();
  }
  track.addEventListener("pointerdown", function (e) {
    track.setPointerCapture(e.pointerId);
    from(e);
    track.onpointermove = from;
    track.onpointerup = track.onpointercancel = function () {
      track.onpointermove = null;
    };
  });
  paint();
  HC.onDone = function () {
    popBack();
  };
}

/* The lights a scene has, by the bridge's ids: the Hue Plus lights of the ids its actions name. */
function hpSceneLights(sid) {
  return (hpSceneInfo(sid).lights || [])
    .filter(Boolean)
    .map(hpEntityOf)
    .filter(Boolean);
}

/* A light of a scene: the panel's tile opens its light screen; Home Control's is a row that opens the light's own popup. */
function hpSceneTile(lid, room) {
  if (typeof hpLightTile === "function") return hpLightTile(lid, room);
  var where = hpRoomOfLight(lid);
  return pill("light", hpName(lid), {
    sub: function () {
      return where ? where.name : "";
    },
    tap: function () {
      showPopup("light:" + lid, true);
    },
  });
}

HP_PAGES["app-speed"] = ["app_dynamic_speed", "tune", hpSpeedPage];
HP_PAGES["app-scene"] = ["app_edit_scene", "scene", hpScenePage];

function hpSyncEntities(test) {
  var h = H();
  return Object.keys(h.states)
    .filter(function (id) {
      var e = h.entities[id];
      return test(h, id) && !(e && e.hidden);
    })
    .sort();
}

/* The panel's pages end with DONE or SAVE in the bar of the page (`HC.onDone = function`). Home Control's popups have no such button, so there the same function is a row at the end of the page (DONE keeps what the
 page holds, as it does in the panel). */
var HP_DONE_PAGE = null;

if (!window.HueHost)
  Object.defineProperty(HC, "onDone", {
    configurable: true,
    get: function () {
      return HP_DONE_PAGE && HP_DONE_PAGE.fn;
    },
    set: function (fn) {
      if (!HP_DONE_PAGE) return;
      HP_DONE_PAGE.fn = fn;
      if (HP_DONE_PAGE.row) HP_DONE_PAGE.row.remove();
      HP_DONE_PAGE.row = null;
      if (!fn) return;
      HP_DONE_PAGE.row = pill("check", _T("hm_done"), { tap: fn });
      HP_DONE_PAGE.row.classList.add("hp-done");
      HP_DONE_PAGE.body.appendChild(HP_DONE_PAGE.row);
    },
  });
