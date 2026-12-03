/* The popup of a vacuum, for any vacuum: its battery and readings, start, pause and dock, its suction when it lists speeds, and the entities of its device. A map, rooms and the settings for cleaning them are not drawn here: a vacuum appliance (app/appliancevac.js) is built for them from the entities the person chooses, so no one vacuum model is known to the dashboard. */

/* A robot vacuum's top row is its battery with the readings it reports (cleaning area and time), in the same tiles as every other reading. */
function vacSummary(b, id) {
  var inf = devInfo(id, { battery: true }),
    /* What the person bound under modes or care values is shown there, not a second time here. */
    bound = ((UIDEV[id] && UIDEV[id].vx && (UIDEV[id].vx.care || []).concat(UIDEV[id].vx.modes || [])) || []),
    nums = inf.read
      .filter(function (e) {
        return dom(e) === "sensor" && bound.indexOf(e) < 0;
      })
      .slice(0, 5),
    items = [
      [
        _T("battery"),
        function () {
          var l = vacBattery(id);
          return l !== undefined ? l + "%" : "–";
        },
      ],
    ].concat(
      nums.map(function (e) {
        return [
          advName(e),
          function () {
            return entVal(e);
          },
        ];
      })
    );
  b.appendChild(glance(items, 3));
}

function vacPopup(b, id) {
  vacWatch(b, id);
  vacSummary(b, id);
  vacGeneric(b, id);
  readingsBlock(b, id, { battery: true, noNums: true, noCare: true });
  vacProfile(b, id);
}

function vacGeneric(b, id) {
  b.appendChild(
    pill("vac", _T("status"), {
      on: function () {
        return ["cleaning", "returning"].indexOf(V_(id)) >= 0;
      },
      sub: function () {
        var a = A(id);
        return a["vacuum.status_desc"] || cap(V_(id));
      },
    })
  );
  var can = { start: true, pause: true, dock: true },
    tr = mk("div", "rrow"),
    start = rbtn("play", function () {
      if (can.start) call("vacuum", "start", { entity_id: id });
    }, _T("start")),
    pause = rbtn("pause", function () {
      if (can.pause) call("vacuum", "pause", { entity_id: id });
    }, _T("pause")),
    dock = rbtn("home", function () {
      if (can.dock) call("vacuum", "return_to_base", { entity_id: id });
    }, _T("dock"));
  [start, pause, dock].forEach(function (x) {
    tr.appendChild(x);
  });
  /* What the vacuum can do now: Pause only while it cleans, Start unless it already cleans, Dock unless it is docked or on its way. */
  function paint() {
    var st = V_(id),
      gone = !svOk(id);
    can.start = !(gone || st === "cleaning");
    can.pause = !gone && st === "cleaning";
    can.dock = !(gone || st === "docked" || st === "returning");
    start.classList.toggle("na", !can.start);
    pause.classList.toggle("na", !can.pause);
    dock.classList.toggle("na", !can.dock);
  }
  paint();
  reg(paint);
  b.appendChild(tr);
  var speeds = A(id).fan_speed_list;
  if (Array.isArray(speeds) && speeds.length) {
    var g = mk("div", "grid3");
    g.appendChild(
      selectTile(
        _T("vac_fan_speed"),
        function () {
          return A(id).fan_speed_list || [];
        },
        function () {
          return A(id).fan_speed;
        },
        function (v) {
          call("vacuum", "set_fan_speed", { entity_id: id, fan_speed: v });
        },
        "fan",
        optionFmt(id, "fan_speed")
      )
    );
    b.appendChild(g);
  }
}
