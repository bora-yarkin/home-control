/* Invented machines for the monitoring widgets (decision D-54): every name, id and value here is made up. They publish their state the way a collector that pushes
   sensors through Home Assistant's REST API does: one entity per machine with its metrics as attributes, a few numeric entities beside it, a summary, lists of jobs and
   transfers, drives and website checks. Some are missing, unknown, unreachable or stale on purpose. The Lab page (buildLab) is built from them with the dashboard's own
   widgets, the way a person would in the editor. */

const sec = 1000;

function at(entity_id, value, attributes, ageSeconds = 20) {
  const when = new Date(Date.now() - ageSeconds * sec).toISOString();
  return [entity_id, { entity_id, state: String(value), attributes, last_changed: when, last_updated: when, context: {} }];
}

const now = () => Math.round(Date.now() / 1000);

function machine(key, name, kind, state, over = {}, age = 20) {
  const base =
    state === "online"
      ? {
          name,
          kind,
          os: "Example Linux 12",
          uptime_seconds: 3 * 86400 + 4 * 3600,
          cpu_percent: 12.4,
          cpu_count: 4,
          load_1m: 0.42,
          load_5m: 0.38,
          load_15m: 0.31,
          memory_total_bytes: 8589934592,
          memory_used_bytes: 3221225472,
          memory_percent: 37.5,
          swap_total_bytes: 2147483648,
          swap_used_bytes: 104857600,
          disks: [
            { mount: "/", size_bytes: 64424509440, used_bytes: 21474836480, used_percent: 33.3 },
            { mount: "/data", size_bytes: 1099511627776, used_bytes: 439804651110, used_percent: 40 },
          ],
          network_rx_bytes_per_second: 182000,
          network_tx_bytes_per_second: 64000,
          failed_units: [],
          containers: [
            { name: "web", state: "running", status: "Up 3 days" },
            { name: "cache", state: "running", status: "Up 3 days" },
          ],
          updates_pending: 0,
          reboot_required: false,
        }
      : { name, kind };
  return at("sensor.mon_" + key, state, { friendly_name: name, updated: now() - age, ...base, ...over }, age);
}

function numbers(key, name, cpu, mem, disk, age = 20) {
  return [
    at("sensor.mon_" + key + "_cpu", cpu, { friendly_name: name + " CPU", unit_of_measurement: "%", state_class: "measurement", updated: now() - age }, age),
    at("sensor.mon_" + key + "_memory", mem, { friendly_name: name + " memory", unit_of_measurement: "%", state_class: "measurement", updated: now() - age }, age),
    at("sensor.mon_" + key + "_disk", disk, { friendly_name: name + " disk", unit_of_measurement: "%", state_class: "measurement", updated: now() - age }, age),
  ];
}

export function monStates() {
  return [
    machine("atlas", "Atlas", "host", "online", { temperatures_celsius: { "cpu package": 58, board: 39 }, fans_rpm: { fan1: 1180 } }),
    ...numbers("atlas", "Atlas", 18.2, 61.3, 22.4),
    at("sensor.mon_atlas_temperature", 58, { friendly_name: "Atlas CPU temperature", unit_of_measurement: "°C", device_class: "temperature", state_class: "measurement", updated: now() - 20 }),
    machine("birch", "Birch", "vm", "online", {
      disks: [{ mount: "/", size_bytes: 42949672960, used_bytes: 39728447488, used_percent: 92.5 }],
      failed_units: ["nightly-report.service"],
      containers: [
        { name: "gateway", state: "running", status: "Up 2 hours" },
        { name: "worker", state: "exited", status: "Exited (1) 5 minutes ago" },
      ],
      updates_pending: 7,
      reboot_required: true,
    }),
    ...numbers("birch", "Birch", 71.8, 83.1, 92.5),
    machine("cedar", "Cedar (test)", "vm", "stopped"),
    ...numbers("cedar", "Cedar (test)", "unknown", "unknown", "unknown"),
    machine("delta", "Delta", "container", "unreachable"),
    ...numbers("delta", "Delta", "unknown", "unknown", "unknown"),
    machine("echo", "Echo", "container", "online", {}, 900),
    ...numbers("echo", "Echo", 3.1, 22.4, 14.9, 900),
    at("sensor.mon_summary", "problem", {
      friendly_name: "Lab summary",
      updated: now() - 20,
      machines: ["atlas", "birch", "cedar", "delta", "echo"],
      problems: ["Delta is unreachable", "Birch: / is 92.5% full", "Birch: service nightly-report.service failed", "Birch: container worker is exited"],
    }),
    at("sensor.mon_jobs", 2, {
      friendly_name: "Lab jobs",
      updated: now() - 20,
      running: [
        { machine: "atlas", job: "snapshot", result: "running", last_run: now() - 1500, duration_seconds: null },
        { machine: "birch", job: "upload", result: "running", last_run: now() - 600, duration_seconds: null },
      ],
      failed: [{ machine: "birch", job: "nightly-report", result: "failed", last_run: now() - 7200, duration_seconds: 41 }],
      recent: [
        { machine: "atlas", job: "updates", result: "ok", last_run: now() - 3600, duration_seconds: 12, next_run: now() + 82800 },
        { machine: "birch", job: "nightly-report", result: "failed", last_run: now() - 7200, duration_seconds: 41, next_run: now() + 79200 },
        { machine: "echo", job: "trim", result: "ok", last_run: now() - 86400, duration_seconds: 3, next_run: now() + 518400 },
        { machine: "atlas", job: "snapshot", result: "running", last_run: now() - 1500, duration_seconds: null },
      ],
    }),
    at("sensor.mon_transfers", "running", {
      friendly_name: "Lab transfers",
      updated: now() - 20,
      local_backup: { guest: 101, percent: 64, done: "41 GiB", total: "64 GiB", read_speed: "88 MiB/s", write_speed: "80 MiB/s" },
      offsite: {
        atlas: { status: "running", last_start: now() - 1200, last_end: null, details: [] },
        birch: { status: "idle", last_start: now() - 30000, last_end: now() - 26000, details: ["processed 1 204 files, 12.3 GiB in 1:06:40"] },
      },
      sync: [
        { job: "Photos", status: "ok", changes: 14, errors: 0, conflicts: 0, duration: "00:01:12", speed: "4.1 MB/s" },
        { job: "Documents", status: "errors", changes: 2, errors: 3, conflicts: 1, duration: "00:00:09", speed: "120 KB/s" },
      ],
    }),
    at("sensor.mon_backups", "stale", {
      friendly_name: "Lab backups",
      updated: now() - 20,
      guests: {
        100: { count: 7, last: now() - 30000, size_bytes: 34359738368, verified: "ok" },
        101: { count: 0, last: null, size_bytes: 68719476736, verified: null },
      },
      guests_without_recent_backup: ["101"],
    }),
    at("sensor.mon_drive_a", "passed", { friendly_name: "Drive EXAMPLE-HDD-2T", model: "EXAMPLE-HDD-2T", type: "hdd", health_passed: true, temperature_celsius: 47, power_on_hours: 14200, reallocated_sectors: 0, pending_sectors: 0, health_percent: null, updated: now() - 20 }),
    at("sensor.mon_drive_a_temperature", 47, { friendly_name: "Drive EXAMPLE-HDD-2T temperature", unit_of_measurement: "°C", device_class: "temperature", state_class: "measurement", updated: now() - 20 }),
    at("sensor.mon_drive_b", "passed", { friendly_name: "Drive EXAMPLE-SSD-1T", model: "EXAMPLE-SSD-1T", type: "ssd", health_passed: true, temperature_celsius: 41, power_on_hours: 9100, wear_percent: 4, health_percent: 96, updated: now() - 20 }),
    at("sensor.mon_drive_b_health", 96, { friendly_name: "Drive EXAMPLE-SSD-1T health", unit_of_measurement: "%", state_class: "measurement", updated: now() - 20 }),
    at("binary_sensor.mon_site_one", "on", { friendly_name: "example.org health", device_class: "connectivity" }, 40),
    at("binary_sensor.mon_site_two", "off", { friendly_name: "status.example.org health", device_class: "connectivity" }, 300),
  ];
}

/* Invented history for the numeric entities: a gentle curve with a bump, one point every ten minutes. */
export function monHistory(msg) {
  const ids = (msg.entity_ids || []).filter((id) => id.startsWith("sensor.mon_"));
  if (!ids.length) return null;
  const start = Date.parse(msg.start_time),
    end = Date.parse(msg.end_time),
    step = Math.max(600000, Math.round((end - start) / 300)),
    out = {};
  ids.forEach((id, k) => {
    const pts = [];
    for (let t = start, i = 0; t <= end; t += step, i++) {
      const v = 30 + 18 * Math.sin(i / 9 + k) + 9 * Math.sin(i / 2.3 + k * 2) + (i % 37 === 0 ? 25 : 0);
      pts.push({ s: String(Math.round(Math.max(1, Math.min(99, v)) * 10) / 10), lu: t / 1000 });
    }
    out[id] = pts;
  });
  return out;
}

/* The Lab page, built with the dashboard's own widgets and settings: a repeated popup for the machines (each opening the same popup filled in with that machine),
   the problem list, jobs and transfers as lists, charts, drives and website checks. */
export function buildLab(w) {
  const wd = (type, wid, name, icon, wx, sz) => w.cleanDev({ kind: "widget", id: "", w: type, wid, name, icon, wx, ...(sz ? { sz } : {}) });
  w.UI.rooms.push({ id: "lab", name: "Lab", short: "Lab", icon: "mdi:server", area: "" });
  w.UI.layout.rooms.lab = [
    {
      id: "overview",
      k: "devs",
      t: "Overview",
      i: "info",
      hide: false,
      devs: [
        wd("status", "wstat", "Status", "check", {}),
        wd("value", "wsum", "Status", "info", { id: "sensor.mon_summary", bad: ["problem"], st: 180, ts: "updated" }, "xs"),
        wd("value", "wsite1", "example.org", "info", { id: "binary_sensor.mon_site_one", bad: ["off"] }, "xs"),
        wd("value", "wsite2", "status.example.org", "info", { id: "binary_sensor.mon_site_two", bad: ["off"], att: 1 }, "xs"),
        wd("value", "wtemp", "CPU temperature", "thermo", { id: "sensor.mon_atlas_temperature", w: 70, p: 85, st: 180 }, "xs"),
        wd("list", "wprob", "Problems", "alert", { id: "sensor.mon_summary", at: "problems", nm: "$value", he: 1, max: 10 }),
      ],
    },
    {
      id: "machines",
      k: "devs",
      t: "Machines",
      i: "apps",
      hide: false,
      devs: [
        wd("popup", "wlab", "Machines", "apps", {
          rep: {
            pre: "sensor.mon_",
            has: "kind",
            s1: { at: "cpu_percent", f: "pct", l: "CPU", bar: 100 },
            s2: { at: "memory_percent", f: "pct", l: "RAM", bar: 100 },
            vn: { online: "Running", unreachable: "Not answering" },
            bad: ["unreachable"],
            st: 180,
            att: 1,
          },
        }),
      ],
    },
    {
      id: "labpop",
      k: "devs",
      of: "wlab",
      hide: false,
      devs: [
        wd("ring", "wrcpu", "CPU", "plug", { id: "@_cpu", max: 100, w: 70, p: 90 }, "xs"),
        wd("ring", "wrmem", "Memory", "plug", { id: "@_memory", max: 100, w: 80, p: 95 }, "xs"),
        wd("ring", "wrdsk", "Disk", "plug", { id: "@_disk", max: 100, w: 85, p: 95 }, "xs"),
        wd("value", "wvup", "Uptime", "clock", { id: "@", at: "uptime_seconds", f: "dur" }, "xs"),
        wd("value", "wvload", "Load", "info", { id: "@", at: "load_1m", dp: 2 }, "xs"),
        wd("value", "wvupd", "Updates", "info", { id: "@", at: "updates_pending", w: 1, p: 20 }, "xs"),
        wd("value", "wvrx", "Network in", "info", { id: "@", at: "network_rx_bytes_per_second", f: "bps" }, "xs"),
        wd("value", "wvboot", "Reboot", "restart", { id: "@", at: "reboot_required", bad: ["true"] }, "xs"),
        wd("chart", "wchm", "History", "thermo", { ds: [{ id: "@_cpu", name: "CPU" }, { id: "@_memory", name: "Memory" }, { id: "@_disk", name: "Disk" }], r: "24h", w: 80, p: 90 }),
        wd("list", "wldisk", "Disks", "sd", { id: "@", at: "disks", nm: "mount", vl: "used_percent", f: "pct", bar: 100, pf: "used_percent", po: "above", pv: "90" }),
        wd("list", "wlcont", "Containers", "apps", { id: "@", at: "containers", nm: "name", vl: "state", sb: "status", pf: "state", po: "not", pv: "running", he: 1, att: 1 }),
        wd("list", "wlunit", "Failed services", "alert", { id: "@", at: "failed_units", nm: "$value", he: 1 }),
      ],
    },
    {
      id: "work",
      k: "devs",
      t: "Jobs and transfers",
      i: "swap",
      hide: false,
      devs: [
        wd("list", "wjrun", "Running", "play", { id: "sensor.mon_jobs", at: "running", nm: "job", sb: "machine", vl: "last_run", f: "ago" }),
        wd("list", "wjfail", "Failed", "alert", { id: "sensor.mon_jobs", at: "failed", nm: "job", sb: "result", vl: "last_run", f: "ago", pf: "result", po: "not", pv: "ok", att: 1, vn: { "nightly-report": "Nightly report" } }),
        wd("list", "wjrec", "Recent", "clock", { id: "sensor.mon_jobs", at: "recent", nm: "job", sb: "machine", vl: "last_run", f: "ago", max: 10, pf: "result", po: "is", pv: "failed" }),
        wd("value", "wbpct", "Backup", "sd", { id: "sensor.mon_transfers", at: "local_backup.percent", f: "pct" }, "xs"),
        wd("value", "wbspd", "Write speed", "sd", { id: "sensor.mon_transfers", at: "local_backup.write_speed" }, "xs"),
        wd("list", "wsync", "Sync jobs", "swap", { id: "sensor.mon_transfers", at: "sync", nm: "job", vl: "status", sb: "speed", pf: "errors", po: "above", pv: "0" }),
        wd("list", "wgst", "Backups by guest", "sd", { id: "sensor.mon_backups", at: "guests", nm: "$key", vl: "last", f: "ago", sb: "verified" }),
      ],
    },
    {
      id: "drives",
      k: "devs",
      t: "Drives",
      i: "sd",
      hide: false,
      devs: [
        wd("value", "wdah", "EXAMPLE-HDD-2T", "sd", { id: "sensor.mon_drive_a", bad: ["failed"] }, "xs"),
        wd("sparkline", "wdat", "HDD temperature", "thermo", { id: "sensor.mon_drive_a_temperature", w: 50, p: 60 }, "s"),
        wd("ring", "wdbh", "SSD health", "sd", { id: "sensor.mon_drive_b_health", max: 100, lo: 1, w: 30, p: 10 }, "xs"),
        wd("chart", "wchall", "CPU of every machine", "thermo", {
          ds: [
            { id: "sensor.mon_atlas_cpu", name: "Atlas" },
            { id: "sensor.mon_birch_cpu", name: "Birch" },
            { id: "sensor.mon_echo_cpu", name: "Echo" },
          ],
          r: "24h",
          w: 70,
          p: 90,
        }),
      ],
    },
  ];
}
