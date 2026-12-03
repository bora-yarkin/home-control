/* Home Control's Hue Plus menu, in the dashboard's Settings: the panel's Automations and Settings tabs (Home and the syncs are the dashboard's own: its lights, lights master, rows and popups), each drawn by the
 panel's own page builder in Home Control's theme. */

var HP_ROOT_TAB = "settings";

function hpRootTabs() {
  return [
    { id: "automations", title: _T("automations"), build: hpAutomationsTab },
    { id: "settings", title: _T("app_settings"), build: hpSettingsTab },
  ];
}

function hpRootPage(b) {
  hmBox(b);
  var bar = mk("div", "htabs"),
    body = mk("div", "htab"),
    buttons = {};
  function show(id) {
    HP_ROOT_TAB = id;
    body.innerHTML = "";
    hpRootTabs()
      .filter(function (t) {
        return t.id === id;
      })[0]
      .build(body);
    Object.keys(buttons).forEach(function (k) {
      buttons[k].classList.toggle("on", k === id);
      buttons[k].setAttribute("aria-pressed", k === id ? "true" : "false");
    });
    refresh();
  }
  hpRootTabs().forEach(function (t) {
    var button = mk("button", "htabb");
    button.type = "button";
    button.textContent = t.title;
    button.addEventListener("click", function () {
      show(t.id);
    });
    buttons[t.id] = button;
    bar.appendChild(button);
  });
  b.appendChild(bar);
  b.appendChild(body);
  show(HP_ROOT_TAB);
}

HP_PAGES["stg-hue"] = ["hue_plus", HP_ICON, hpRootPage];
