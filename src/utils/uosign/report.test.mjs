import assert from "node:assert/strict";
import test from "node:test";

import {
  isSignAlerting,
  normalizeSignRecord,
  normalizeSignReport,
  signAlertFor,
  signAlertsFrom,
  signStatusFor,
  signStatusesFrom,
} from "./report.mjs";

const awake = {
  device: "uo-2f-door",
  level: "ok",
  percent: 37,
  mv: 3712,
  state: "awake",
  next_report_s: 180,
};

const T0 = Date.parse("2026-12-26T05:00:00.000Z");
const at = (overrides) => ({ ...awake, receivedAt: new Date(T0).toISOString(), ...overrides });
const minutes = (n) => T0 + n * 60 * 1000;

test("a report as the sign sends it is accepted", () => {
  assert.deepEqual(normalizeSignReport(awake), awake);
});

test("no battery: percent and mv are null", () => {
  const report = normalizeSignReport({ ...awake, level: "none", percent: null, mv: null });
  assert.equal(report.percent, null);
  assert.equal(report.mv, null);
});

test("sleep without a promise: next_report_s is null", () => {
  const report = normalizeSignReport({ ...awake, state: "manual_sleep", next_report_s: null });
  assert.equal(report.next_report_s, null);
});

test("reports that do not follow the agreement are refused", () => {
  const { next_report_s: _dropped, ...withoutPromise } = awake;
  const bad = [
    null,
    "text",
    [],
    { ...awake, device: "" },
    { ...awake, device: "../etc" },
    { ...awake, level: "full" },
    { ...awake, state: "sleeping" },
    { ...awake, percent: "37" },
    { ...awake, percent: 140 },
    { ...awake, mv: -1 },
    { ...awake, next_report_s: 0 },
    { ...awake, next_report_s: "180" },
    { ...awake, next_report_s: 30 * 24 * 60 * 60 },
    withoutPromise,
  ];
  for (const body of bad) {
    assert.equal(normalizeSignReport(body), null, JSON.stringify(body));
  }
});

test("a saved record needs the time the homepage received it", () => {
  assert.equal(normalizeSignRecord(awake), null);
  assert.equal(normalizeSignRecord({ ...awake, receivedAt: "yesterday" }), null);
  assert.equal(normalizeSignRecord(at()).receivedAt, new Date(T0).toISOString());
});

test("a saved record remembers when the battery trouble began, and nothing while all is well", () => {
  const began = "2026-12-26T03:00:00.000Z";

  assert.equal(normalizeSignRecord(at()).since, null);
  assert.equal(normalizeSignRecord(at({ since: began })).since, null);
  assert.equal(normalizeSignRecord(at({ level: "critical", since: began })).since, began);
  assert.equal(normalizeSignRecord(at({ level: "low" })).since, new Date(T0).toISOString());
  assert.equal(normalizeSignRecord(at({ level: "low", since: "long ago" })).since, new Date(T0).toISOString());
});

test("low, critical, empty and empty sleep count as battery trouble", () => {
  assert.equal(isSignAlerting(awake), false);
  assert.equal(isSignAlerting({ ...awake, level: "none" }), false);
  for (const level of ["low", "critical", "empty"]) {
    assert.equal(isSignAlerting({ ...awake, level }), true, level);
  }
  assert.equal(isSignAlerting({ ...awake, state: "empty_sleep" }), true);
});

test("ok, no battery and never reported: nothing to show", () => {
  assert.equal(signAlertFor(null, T0), null);
  assert.equal(signAlertFor(at(), minutes(1)), null);
  assert.equal(signAlertFor(at({ level: "none", percent: null, mv: null }), minutes(1)), null);
});

test("low and critical show while reports keep coming", () => {
  assert.equal(signAlertFor(at({ level: "low", percent: 18 }), minutes(1)).kind, "low");
  assert.equal(signAlertFor(at({ level: "critical", percent: 6 }), minutes(3)).kind, "critical");
});

test("empty level or empty sleep: out of power", () => {
  assert.equal(signAlertFor(at({ level: "empty", percent: 1 }), minutes(1)).kind, "empty");
  assert.equal(
    signAlertFor(at({ level: "critical", state: "empty_sleep", next_report_s: null }), minutes(600)).kind,
    "empty",
  );
});

test("silent past the promise after low or critical: maybe out of power, with the last report", () => {
  const began = "2026-12-26T03:00:00.000Z";
  const alert = signAlertFor(at({ level: "low", percent: 12, since: began }), minutes(4));
  assert.deepEqual(alert, {
    device: "uo-2f-door",
    kind: "lost",
    percent: 12,
    lastReportAt: new Date(T0).toISOString(),
    since: began,
  });
  assert.equal(signAlertFor(at({ level: "critical", percent: 4 }), minutes(4)).kind, "lost");
});

test("silent past the promise after ok: a network matter, nothing to show", () => {
  assert.equal(signAlertFor(at(), minutes(60)), null);
});

test("night sleep keeps the low reminder until the promised morning, then it is maybe out of power", () => {
  const night = at({ level: "low", percent: 15, state: "night_sleep", next_report_s: 14 * 60 * 60 });
  assert.equal(signAlertFor(night, minutes(13 * 60)).kind, "low");
  assert.equal(signAlertFor(night, minutes(14 * 60 + 1)).kind, "lost");
});

test("manual sleep makes no promise: the low reminder simply stays", () => {
  const sleeping = at({ level: "critical", percent: 8, state: "manual_sleep", next_report_s: null });
  assert.equal(signAlertFor(sleeping, minutes(7 * 24 * 60)).kind, "critical");
});

test("several signs: the most serious first", () => {
  const alerts = signAlertsFrom(
    {
      a: at({ device: "a", level: "low" }),
      b: at({ device: "b", level: "empty" }),
      c: at({ device: "c" }),
      d: at({ device: "d", level: "critical" }),
    },
    minutes(1),
  );
  assert.deepEqual(
    alerts.map((alert) => `${alert.device}:${alert.kind}`),
    ["b:empty", "d:critical", "a:low"],
  );
});

test("the card gets the battery, the state and the last report, but never the voltage", () => {
  assert.deepEqual(signStatusFor(at({}), minutes(1)), {
    device: "uo-2f-door",
    level: "ok",
    percent: 37,
    state: "awake",
    lastReportAt: new Date(T0).toISOString(),
    kind: null,
    quiet: false,
  });
  assert.equal(signStatusFor(null, T0), null);
});

test("the card and the strip agree on what is a warning", () => {
  assert.equal(signStatusFor(at({ level: "low", percent: 18 }), minutes(1)).kind, "low");
  assert.equal(signStatusFor(at({ level: "critical", percent: 7 }), minutes(1)).kind, "critical");
  assert.equal(signStatusFor(at({ level: "low", percent: 18 }), minutes(4)).kind, "lost");
  assert.equal(
    signStatusFor(at({ level: "empty", percent: 1, state: "empty_sleep", next_report_s: null }), T0).kind,
    "empty",
  );
});

test("a healthy sign that went silent is marked quiet, which is not a warning", () => {
  const status = signStatusFor(at({}), minutes(4));
  assert.equal(status.quiet, true);
  assert.equal(status.kind, null);
  assert.equal(signStatusFor(at({}), minutes(3)).quiet, false);
});

test("sleep is not silence: night sleep is quiet only after its promised morning, manual sleep never", () => {
  const night = at({ state: "night_sleep", next_report_s: 10 * 60 * 60 });
  assert.equal(signStatusFor(night, minutes(9 * 60)).quiet, false);
  assert.equal(signStatusFor(night, minutes(10 * 60 + 1)).quiet, true);
  assert.equal(signStatusFor(at({ state: "manual_sleep", next_report_s: null }), minutes(60 * 24 * 3)).quiet, false);
});

test("several signs on the card: by name, healthy ones included", () => {
  const devices = {
    b: at({ device: "b", level: "low", percent: 18 }),
    a: at({ device: "a" }),
  };
  assert.deepEqual(
    signStatusesFrom(devices, minutes(1)).map((status) => [status.device, status.kind]),
    [
      ["a", null],
      ["b", "low"],
    ],
  );
  assert.deepEqual(signStatusesFrom({}, T0), []);
  assert.deepEqual(signStatusesFrom(undefined, T0), []);
});
