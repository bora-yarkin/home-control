"use strict";
/* The phone's Back (Android's back gesture, the browser's Back button) and the Escape key close what is on top of the page, one step at a time: an open
   menu, then a question sheet, then a popup over another, then a popup's previous page, then the popup (decision D-63). Without this, Back leaves the
   dashboard while a popup is open.

   How: while anything is open, Home Assistant's page (the one around the dashboard's frame) holds one extra entry in the browser's history, as
   Home Assistant's own dialogs do; its address is not changed. An entry added inside the frame does not work: the browser replaces it instead of
   adding one, because Home Assistant writes the frame's page itself. Back takes the entry away and fires popstate; one step is closed, and the entry
   is put back while something is still open. When everything is closed by a tap instead, the leftover entry is taken away quietly. */
var BACK_ARMED = false,
  BACK_SKIP = 0,
  /* the close functions of the question sheets that are open, the newest last */
  BSTACK = [];

/* The window whose history holds the entry: Home Assistant's page, or this one when it cannot be reached. */
var BACK_WIN = (function () {
  try {
    return window.parent && window.parent !== window && window.parent.history ? window.parent : window;
  } catch (e) {
    return window;
  }
})();

function backOpen() {
  return !!(SHEET || BSTACK.length || MENU);
}

/* Closes the topmost open thing; returns false when nothing was open. */
function backStep() {
  if (MENU) {
    closeMenu();
    return true;
  }
  if (BSTACK.length) {
    BSTACK[BSTACK.length - 1]();
    return true;
  }
  if (!SHEET) return false;
  if (LAYERS.length) closeLayer();
  else if (STACK.length) popBack();
  else closeSheet();
  return true;
}

/* Called whenever something opens: makes sure Back has an entry to take. */
function backArm() {
  if (BACK_ARMED) return;
  try {
    BACK_WIN.history.pushState({ hcBack: 1 }, "");
    BACK_ARMED = true;
  } catch (e) {
    /* a frame that may not touch history: Back keeps its old behaviour */
  }
}

/* Called after something closes: once nothing is open, the entry Back would take is removed, without closing anything. */
function backSettle() {
  setTimeout(function () {
    if (!BACK_ARMED || backOpen()) return;
    BACK_ARMED = false;
    /* only an entry of ours is taken away: anything else that is current now (a page Home Assistant opened) is left alone */
    var st = null;
    try {
      st = BACK_WIN.history.state;
    } catch (e) {}
    if (!st || !st.hcBack) return;
    BACK_SKIP++;
    BACK_WIN.history.back();
  }, 0);
}

function backPop() {
  if (BACK_SKIP) {
    BACK_SKIP--;
    return;
  }
  if (!BACK_ARMED) return;
  BACK_ARMED = false;
  backStep();
  /* the step may open the previous page of a popup, or be refused by unsaved changes: whatever is still open keeps an entry */
  setTimeout(function () {
    if (backOpen()) backArm();
  }, 0);
}

BACK_WIN.addEventListener("popstate", backPop);
/* the frame goes when another panel of Home Assistant is opened: its listener must not stay on Home Assistant's page */
window.addEventListener("pagehide", function () {
  BACK_WIN.removeEventListener("popstate", backPop);
});
