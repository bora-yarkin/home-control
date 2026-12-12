"use strict";
/* The phone's Back (Android's back gesture, the browser's Back button) and the Escape key close what is on top of the page, one step at a time: an open
   menu, then a question sheet, then a popup over another, then a popup's previous page, then the popup (decision D-63). Without this, Back leaves the
   dashboard while a popup is open.

   How: while anything is open, the dashboard's frame holds one entry of its own in the browser's history (pushState in the frame, so Home Assistant's own
   address is untouched). Back takes that entry away and fires popstate here; one step is closed, and the entry is put back while something is still
   open. When everything is closed by a tap instead, the leftover entry is taken away quietly. */
var BACK_ARMED = false,
  BACK_SKIP = 0,
  /* the close functions of the question sheets that are open, the newest last */
  BSTACK = [];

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
    history.pushState({ hcBack: 1 }, "");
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
    BACK_SKIP++;
    history.back();
  }, 0);
}

window.addEventListener("popstate", function () {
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
});
