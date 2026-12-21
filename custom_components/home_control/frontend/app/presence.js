/* Wall mode's presence (decision D-79): whether someone is close to this device, somewhere in the room or nobody is there, from the front camera read on
   the device itself. Frames are small grey pictures examined and dropped at once: nothing from the camera is kept beyond the numbers here, nothing is
   sent and nothing is shown, and this file calls no HA function. Faces are found by pico.js (vendor/pico.js with its cascade vendor/facefinder), loaded
   only when presence is started. Without a camera presence never says nobody, so a missing camera never turns the screen black. */

var PRESENCE_W = 160,
  PRESENCE_H = 120,
  PRESENCE_FRAME_MS = 250 /* 4 frames a second */,
  PRESENCE_PIXEL_DIFF = 25 /* a pixel moved when its grey changed by more than this */,
  PRESENCE_MOVED = 0.02 /* movement when more than this share of the pixels moved */,
  PRESENCE_FACE_FRAMES = 4 /* a face counts when it was found in ... */,
  PRESENCE_FACE_HITS = 2 /* ... at least this many of the last frames */,
  PRESENCE_DOWN_MS = 5000 /* close stays close this long after the close face was last counted */,
  PRESENCE_CLOSE = 0.125 /* close without a calibration: a face at least this share of the frame's width */,
  PRESENCE_MARGIN = 0.05 /* a calibration's range of face centres is widened by this when a face is checked */,
  CALIB_COUNT_S = 10 /* the countdown before recording, in seconds ... */,
  CALIB_RECORD_S = 10 /* ... and the recording */,
  CALIB_START_MS = 2000 /* the starting spot's size is read from the first 2 s that saw faces */;

/* The share of the pixels whose grey changed by more than PRESENCE_PIXEL_DIFF between two frames of the same size (0 when there is nothing to compare). */
function presenceMotion(prev, cur) {
  if (!prev || !cur || prev.length !== cur.length || !cur.length) return 0;
  var moved = 0,
    limit = PRESENCE_PIXEL_DIFF;
  for (var i = 0; i < cur.length; i++) {
    var d = cur[i] - prev[i];
    if (d > limit || d < -limit) moved++;
  }
  return moved / cur.length;
}

function presenceFraction(v) {
  return typeof v === "number" && v >= 0 && v <= 1;
}

/* Whether a face ({x, y, s}: its centre and its width as shares of the frame) is close: at least as big as the calibration's starting spot and inside
   the range of centres it recorded, widened by PRESENCE_MARGIN; without a calibration, at least PRESENCE_CLOSE of the frame's width. */
function presenceClose(face, calib) {
  if (!face || !presenceFraction(face.s) || !presenceFraction(face.x) || !presenceFraction(face.y)) return false;
  if (!calib) return face.s >= PRESENCE_CLOSE;
  var m = PRESENCE_MARGIN;
  return face.s >= calib.min && face.x >= calib.x0 - m && face.x <= calib.x1 + m && face.y >= calib.y0 - m && face.y <= calib.y1 + m;
}

/* The next presence state from the one before (null at the start) and one frame's observation ({moved: share of pixels, faces: [{x, y, s}]}).
   faceHits keeps the last PRESENCE_FACE_FRAMES frames: 0 no face, 1 a face, 2 a close face; a face counts when PRESENCE_FACE_HITS of them have one.
   since is when the state was last confirmed (close: the close face last counted; room: someone last seen) and, for nobody, when it began.
   Going up (nobody → room → close) is at once; close goes down to the room PRESENCE_DOWN_MS after the close face was last counted, and the room goes
   to nobody after off_after seconds with neither movement nor a counted face. It starts in the room, never at nobody. */
function presenceState(prevState, obs, now, settings) {
  var st = prevState || { state: "room", since: now, faceHits: [] };
  var calib = (settings && settings.calib) || null,
    off = settings && settings.off_after,
    offMs = (typeof off === "number" && off % 60 === 0 && off >= 60 && off <= 3600 ? off : 600) * 1000; /* a whole minute from 1 to 60 */
  var faces = (obs && obs.faces) || [],
    hit = 0;
  for (var i = 0; i < faces.length; i++) {
    if (presenceClose(faces[i], calib)) {
      hit = 2;
      break;
    }
    if (faces[i] && presenceFraction(faces[i].s) && faces[i].s > 0) hit = 1;
  }
  var hits = (st.faceHits || []).concat([hit]).slice(-PRESENCE_FACE_FRAMES);
  var faceSeen = 0,
    closeSeen = 0;
  hits.forEach(function (h) {
    if (h >= 1) faceSeen++;
    if (h === 2) closeSeen++;
  });
  var close = closeSeen >= PRESENCE_FACE_HITS,
    someone = close || faceSeen >= PRESENCE_FACE_HITS || ((obs && obs.moved) || 0) > PRESENCE_MOVED;
  var state = st.state,
    since = st.since;
  if (close) {
    state = "close";
    since = now;
  } else if (state === "close") {
    if (now - since >= PRESENCE_DOWN_MS) {
      state = "room";
      /* the close face was the last sign of someone, unless there is one now */
      if (someone) since = now;
    }
  } else if (someone) {
    state = "room";
    since = now;
  } else if (state === "room" && now - since >= offMs) {
    state = "nobody";
    since = now;
  }
  return { state: state, since: since, faceHits: hits };
}

/* The calibration from the faces recorded while someone walked towards the device ([{t, x, y, s}], one for each frame that saw a face): min is the
   median size of the first CALIB_START_MS that saw faces (the starting spot), x0..x1 and y0..y1 the range of the centres seen joined with the previous
   calibration's, at when it was made. Null when no face was seen, so the caller keeps the earlier one. */
function calibrationFrom(samples, previous) {
  var good = (samples || []).filter(function (p) {
    return p && typeof p.t === "number" && isFinite(p.t) && presenceFraction(p.x) && presenceFraction(p.y) && presenceFraction(p.s) && p.s > 0;
  });
  if (!good.length) return null;
  var first = Math.min.apply(
    null,
    good.map(function (p) {
      return p.t;
    })
  );
  var sizes = good
    .filter(function (p) {
      return p.t < first + CALIB_START_MS;
    })
    .map(function (p) {
      return p.s;
    })
    .sort(function (a, b) {
      return a - b;
    });
  var mid = sizes.length >> 1,
    min = sizes.length % 2 ? sizes[mid] : (sizes[mid - 1] + sizes[mid]) / 2;
  var xs = good.map(function (p) {
      return p.x;
    }),
    ys = good.map(function (p) {
      return p.y;
    });
  var c = { min: min, x0: Math.min.apply(null, xs), x1: Math.max.apply(null, xs), y0: Math.min.apply(null, ys), y1: Math.max.apply(null, ys) };
  var old = previous || null;
  if (old && [old.x0, old.x1, old.y0, old.y1].every(presenceFraction)) {
    c.x0 = Math.min(c.x0, old.x0);
    c.x1 = Math.max(c.x1, old.x1);
    c.y0 = Math.min(c.y0, old.y0);
    c.y1 = Math.max(c.y1, old.y1);
  }
  ["min", "x0", "x1", "y0", "y1"].forEach(function (k) {
    c[k] = Math.round(c[k] * 10000) / 10000;
  });
  c.at = new Date().toISOString();
  return c;
}

/* ---- The camera on this device ---- */

/* What presence says now. state: close, room or nobody. available: false while there is no camera picture to read (stopped, starting, refused, no
   camera, ended, the page in the background); it is never nobody then. luma: the mean grey (0–255) of the last frame, null without one. reason: why it
   is not available ("" while it is or while it starts, "off" when stopped; presenceReasonText gives the words). */
var PRESENCE = { state: "room", available: false, luma: null, reason: "off" };

/* The running camera. run counts the starts and stops, so what an earlier start finishes late is dropped. The previous frame is kept only to compare
   the next one with; sampler is the calibration's recorder while it records. */
var PRES = {
  run: 0,
  starting: null,
  settings: null,
  onChange: null,
  stream: null,
  track: null,
  video: null,
  ctx: null,
  classify: null,
  timer: null,
  prev: null,
  st: null,
  last: 0,
  sampler: null,
};

var PRESENCE_GAP_MS = 2000 /* frames further apart than this: the page was frozen, the time between is not counted */,
  PRESENCE_SCORE = 50 /* the score pico gives a group of detections that counts as a face (picojs's webcam example) */,
  PRESENCE_FIND = { shiftfactor: 0.1, minsize: 12, maxsize: 120, scalefactor: 1.1 } /* pico's search in a 160×120 frame: faces 12 to 120 px */,
  PRESENCE_LOADING = null;

/* pico.js and its face cascade, from this integration's own files, loaded once and only when presence starts; resolves to pico's classifier. */
function presenceLoad() {
  if (!PRESENCE_LOADING) {
    PRESENCE_LOADING = presenceScript()
      .then(function () {
        return fetch(appFile("vendor/facefinder"));
      })
      .then(function (r) {
        if (!r.ok) throw new Error("facefinder " + r.status);
        return r.arrayBuffer();
      })
      .then(function (buf) {
        /* pico.js copies the cascade's tests into an Int8Array itself, which makes the unsigned bytes signed */
        return window.pico.unpack_cascade(new Uint8Array(buf));
      });
    PRESENCE_LOADING.catch(function () {
      PRESENCE_LOADING = null;
    });
  }
  return PRESENCE_LOADING;
}

function presenceScript() {
  if (window.pico && typeof window.pico.run_cascade === "function") return Promise.resolve();
  return new Promise(function (resolve, reject) {
    var s = document.createElement("script");
    s.src = appFile("vendor/pico.js");
    s.onload = function () {
      if (window.pico && typeof window.pico.run_cascade === "function") resolve();
      else reject(new Error("pico.js"));
    };
    s.onerror = function () {
      reject(new Error("pico.js"));
    };
    document.head.appendChild(s);
  });
}

/* The words for a reason presence is not available, for the device's page and the calibration screen; "" when there is nothing to say. */
function presenceReasonText(reason) {
  switch (reason) {
    case "unsupported":
      return _T("presence_cam_unsupported");
    case "denied":
      return _T("presence_cam_denied");
    case "no_camera":
      return _T("presence_cam_none");
    case "load":
      return _T("presence_cam_load");
    case "ended":
      return _T("presence_cam_ended");
    case "paused":
      return _T("presence_cam_paused");
    case "failed":
      return _T("presence_cam_failed");
    default:
      return "";
  }
}

function presenceErrorReason(e) {
  var n = e && e.name;
  if (n === "NotAllowedError" || n === "SecurityError" || n === "PermissionDeniedError") return "denied";
  if (n === "NotFoundError" || n === "OverconstrainedError" || n === "DevicesNotFoundError") return "no_camera";
  return "failed";
}

function presenceFail(reason) {
  var e = new Error(reason);
  e.presenceReason = reason;
  return e;
}

function presenceSet(state) {
  if (PRESENCE.state === state) return;
  PRESENCE.state = state;
  if (PRES.onChange) PRES.onChange(state);
}

/* No camera picture to read: presence is not available, and nobody becomes the room so a missing camera never leaves the screen black. */
function presenceLost(reason) {
  PRESENCE.available = false;
  PRESENCE.reason = reason;
  PRESENCE.luma = null;
  PRES.prev = null;
  if (PRESENCE.state === "nobody") presenceSet("room");
}

function presenceRelease(stream) {
  if (stream)
    stream.getTracks().forEach(function (t) {
      t.onended = null;
      t.stop();
    });
}

/* Closes the camera and forgets every frame. */
function presenceHalt() {
  if (PRES.timer) clearInterval(PRES.timer);
  presenceRelease(PRES.stream);
  if (PRES.video) {
    PRES.video.pause();
    PRES.video.srcObject = null;
  }
  PRES.timer = PRES.stream = PRES.track = PRES.video = PRES.ctx = PRES.prev = PRES.st = null;
}

/* Why a camera that is not available may work if it is opened again: it ended (taken away, or a web view ended it in the background), or opening it
   or loading the face finder failed. Refused, missing and unsupported cameras stay as they are until presence is stopped and started. */
var PRESENCE_RETRY = ["ended", "failed", "load"];

/* Starts presence on this device: the front camera, 4 frames a second, onChange(state) when the state changes. A start while one runs or opens (or
   was refused, or found no camera) only takes the new settings and callback; a start after the camera ended or failed (PRESENCE_RETRY) opens it
   again. The promise resolves when the camera runs or is known not to be available; it never rejects. */
function presenceStart(settings, onChange) {
  PRES.settings = settings || null;
  PRES.onChange = onChange || null;
  var again = !!PRES.starting && !PRESENCE.available && PRESENCE_RETRY.indexOf(PRESENCE.reason) >= 0;
  if (PRES.starting && !again) return PRES.starting;
  /* the camera that ended (it may still be held, when a frame found it ended) is let go before another is opened */
  if (again) presenceHalt();
  var run = ++PRES.run,
    md = navigator.mediaDevices,
    stream = null;
  PRESENCE.reason = "";
  if (!md || typeof md.getUserMedia !== "function") {
    presenceLost("unsupported");
    return (PRES.starting = Promise.resolve());
  }
  PRES.starting = md
    .getUserMedia({ video: { facingMode: "user", width: 320, height: 240 }, audio: false })
    .then(
      function (s) {
        stream = s;
        if (run !== PRES.run) return null;
        return presenceLoad().catch(function () {
          throw presenceFail("load");
        });
      },
      function (e) {
        throw presenceFail(presenceErrorReason(e));
      }
    )
    .then(function (classify) {
      if (run !== PRES.run) return presenceRelease(stream);
      presenceBegin(stream, classify);
    })
    .catch(function (e) {
      presenceRelease(stream);
      if (run !== PRES.run) return;
      presenceHalt();
      presenceLost((e && e.presenceReason) || "failed");
    });
  return PRES.starting;
}

/* The camera is open: a video and a 160×120 canvas that are never put on the page, and the frame timer. */
function presenceBegin(stream, classify) {
  var track = stream.getVideoTracks()[0];
  if (!track) throw presenceFail("no_camera");
  var video = document.createElement("video"),
    canvas = document.createElement("canvas");
  video.muted = true;
  video.playsInline = true;
  video.setAttribute("playsinline", "");
  video.srcObject = stream;
  canvas.width = PRESENCE_W;
  canvas.height = PRESENCE_H;
  var ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw presenceFail("failed");
  var run = PRES.run;
  PRES.stream = stream;
  PRES.track = track;
  PRES.video = video;
  PRES.ctx = ctx;
  PRES.classify = classify;
  PRES.prev = PRES.st = null;
  PRES.last = 0;
  /* the camera taken away (permission revoked, another app, unplugged): not available, and it stays off until presence is started again */
  track.onended = function () {
    if (run !== PRES.run) return;
    presenceHalt();
    presenceLost("ended");
  };
  var playing = video.play();
  if (playing && playing.catch) playing.catch(function () {});
  PRES.timer = setInterval(presenceFrame, PRESENCE_FRAME_MS);
}

/* One frame: drawn small and grey, its mean grey, the movement since the frame before, the faces in it, and the state from them. */
function presenceFrame() {
  var video = PRES.video,
    track = PRES.track;
  if (!video || !PRES.ctx) return;
  /* no picture now: the page in the background or the camera muted, the camera gone, or no picture yet */
  var why = document.hidden || track.muted ? "paused" : track.readyState !== "live" ? "ended" : video.readyState < 2 ? "" : null;
  if (why !== null) {
    presenceLost(why);
    return;
  }
  var now = Date.now();
  if (!PRESENCE.available || now - PRES.last > PRESENCE_GAP_MS) {
    /* a picture again after none, or after the page was frozen: the time without one counts as nothing */
    PRES.st = { state: PRESENCE.state, since: now, faceHits: [] };
    PRES.prev = null;
  }
  PRESENCE.available = true;
  PRESENCE.reason = "";
  PRES.last = now;
  PRES.ctx.drawImage(video, 0, 0, PRESENCE_W, PRESENCE_H);
  var rgba = PRES.ctx.getImageData(0, 0, PRESENCE_W, PRESENCE_H).data,
    grey = new Uint8Array(PRESENCE_W * PRESENCE_H),
    sum = 0;
  for (var i = 0, j = 0; i < grey.length; i++, j += 4) {
    var g = ((2 * rgba[j] + 7 * rgba[j + 1] + rgba[j + 2]) / 10) | 0;
    grey[i] = g;
    sum += g;
  }
  PRESENCE.luma = Math.round(sum / grey.length);
  var moved = presenceMotion(PRES.prev, grey);
  PRES.prev = grey;
  var faces = presenceFaces(grey);
  if (PRES.sampler) PRES.sampler(faces, now);
  PRES.st = presenceState(PRES.st, { moved: moved, faces: faces }, now, PRES.settings);
  presenceSet(PRES.st.state);
}

function presenceShare(v) {
  return Math.max(0, Math.min(1, v));
}

/* The faces pico finds in a grey frame, as {x, y, s}: the centre and the width as shares of the frame. */
function presenceFaces(grey) {
  var P = window.pico;
  var dets = P.run_cascade({ pixels: grey, nrows: PRESENCE_H, ncols: PRESENCE_W, ldim: PRESENCE_W }, PRES.classify, PRESENCE_FIND);
  return P.cluster_detections(dets, 0.2)
    .filter(function (d) {
      return d[3] > PRESENCE_SCORE;
    })
    .map(function (d) {
      return { x: presenceShare(d[1] / PRESENCE_W), y: presenceShare(d[0] / PRESENCE_H), s: presenceShare(d[2] / PRESENCE_W) };
    });
}

/* Stops presence: every camera track, the timer and the frames; the state goes back to the room. */
function presenceStop() {
  PRES.run++;
  presenceHalt();
  PRES.starting = PRES.sampler = PRES.onChange = PRES.settings = null;
  PRESENCE.state = "room";
  PRESENCE.available = false;
  PRESENCE.luma = null;
  PRESENCE.reason = "off";
}

/* ---- The walking calibration ---- */

/* A full-screen layer (not a popup) counts down CALIB_COUNT_S seconds while the person goes to where close should start, then CALIB_RECORD_S seconds
   while they walk slowly towards the device and the biggest face of each frame is recorded; then it says what came of it for a moment and gives
   done(calib), or done(null) when no face was seen, the camera is not available or the layer was tapped away (the caller keeps the earlier
   calibration). With presence off it opens the camera for itself and closes it afterwards, unless wall mode's presence was started meanwhile.
   Nothing from the camera is shown. */
function presenceCalibrate(settings, done) {
  var own = !PRES.starting;
  if (own) presenceStart(settings, null);
  var el = mk("div", "wallcal"),
    num = mk("div", "wallcal-n"),
    words = mk("div", "wallcal-t"),
    hint = mk("div", "wallcal-h");
  words.setAttribute("aria-live", "polite");
  var phase = "count",
    left = CALIB_COUNT_S,
    samples = [],
    calib = null,
    timer = null,
    over = false;
  function record(faces, t) {
    var big = null;
    faces.forEach(function (f) {
      if (!big || f.s > big.s) big = f;
    });
    if (big) samples.push({ t: t, x: big.x, y: big.y, s: big.s });
  }
  /* the camera was refused, is missing or went away: no reason to count on */
  function unavailable() {
    return !PRESENCE.available && PRESENCE.reason !== "" && PRESENCE.reason !== "paused";
  }
  function show() {
    num.textContent = String(left);
    words.textContent = phase === "count" ? _T("wallcal_start") : _T("wallcal_walk");
  }
  function step() {
    left--;
    if (unavailable()) return result();
    if (left > 0) {
      show();
      timer = setTimeout(step, 1000);
      return;
    }
    if (phase === "count") {
      phase = "record";
      left = CALIB_RECORD_S;
      PRES.sampler = record;
      show();
      timer = setTimeout(step, 1000);
      return;
    }
    result();
  }
  function result() {
    if (PRES.sampler === record) PRES.sampler = null;
    phase = "done";
    calib = calibrationFrom(samples, (settings && settings.calib) || null);
    num.textContent = "";
    words.textContent = calib ? _T("wallcal_done") : unavailable() ? presenceReasonText(PRESENCE.reason) : _T("wallcal_no_face");
    hint.textContent = "";
    timer = setTimeout(finish, 3000);
  }
  function finish() {
    if (over) return;
    over = true;
    clearTimeout(timer);
    if (PRES.sampler === record) PRES.sampler = null;
    el.remove();
    /* opened for the calibration and not taken over since by a start with a callback (wall mode's presence) */
    if (own && !PRES.onChange) presenceStop();
    if (done) done(phase === "done" ? calib : null);
  }
  el.addEventListener("click", function (e) {
    e.stopPropagation();
    e.preventDefault();
    finish();
  });
  hint.textContent = _T("wallcal_tap_cancel");
  el.appendChild(num);
  el.appendChild(words);
  el.appendChild(hint);
  document.body.appendChild(el);
  show();
  timer = setTimeout(step, 1000);
}
