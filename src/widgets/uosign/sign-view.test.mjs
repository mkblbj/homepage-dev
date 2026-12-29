import assert from "node:assert/strict";
import test from "node:test";

import { signRows, signView } from "./sign-view.mjs";

const status = (overrides) => ({
  device: "uo-2f-door",
  level: "ok",
  percent: 93,
  state: "awake",
  lastReportAt: "2026-12-29T00:44:00.000Z",
  kind: null,
  quiet: false,
  ...overrides,
});

test("a healthy, awake sign: running, with its battery", () => {
  const view = signView(status());
  assert.equal(view.key, "awake");
  assert.equal(view.tone, "ok");
  assert.equal(view.percent, 93);
  assert.equal(view.fill, 93);
  assert.equal(view.stale, false);
  assert.equal(view.lastReportAt, "2026-12-29T00:44:00.000Z");
});

test("the warnings read the same as on the strip", () => {
  assert.deepEqual(
    ["low", "critical", "empty", "lost"].map((kind) => {
      const view = signView(status({ kind, level: kind === "lost" ? "low" : kind, percent: 9 }));
      return [view.key, view.tone];
    }),
    [
      ["low", "warn"],
      ["critical", "danger"],
      ["empty", "danger"],
      ["lost", "danger"],
    ],
  );
});

test("a warning wins over sleep and silence", () => {
  assert.equal(signView(status({ kind: "low", state: "night_sleep" })).key, "low");
  assert.equal(signView(status({ kind: "empty", quiet: true })).key, "empty");
});

test("a battery figure from a sign that went silent is shown as old, never as current", () => {
  assert.equal(signView(status({ quiet: true })).key, "quiet");
  assert.equal(signView(status({ quiet: true })).stale, true);
  assert.equal(signView(status({ quiet: true })).tone, "muted");
  assert.equal(signView(status({ kind: "lost", level: "low", percent: 18, quiet: true })).stale, true);
  assert.equal(signView(status({ kind: "low", level: "low", percent: 18 })).stale, false);
});

test("sleeping signs are calm, not silent", () => {
  assert.deepEqual(
    ["night_sleep", "manual_sleep"].map((state) => signView(status({ state })).key),
    ["nightSleep", "manualSleep"],
  );
  assert.equal(signView(status({ state: "night_sleep" })).tone, "calm");
});

test("the last report time is written only when it is not simply now", () => {
  const shown = (overrides) => signView(status(overrides)).timed;
  assert.equal(shown({}), false);
  assert.equal(shown({ kind: "low", level: "low" }), false);
  assert.equal(shown({ kind: "critical", level: "critical" }), false);
  assert.equal(shown({ state: "night_sleep" }), true);
  assert.equal(shown({ state: "manual_sleep" }), true);
  assert.equal(shown({ quiet: true }), true);
  assert.equal(shown({ kind: "lost", level: "low", quiet: true }), true);
  assert.equal(shown({ kind: "empty", level: "empty", state: "empty_sleep" }), true);
  assert.equal(shown({ quiet: true, lastReportAt: null }), false);
});

test("no battery fitted: no figure and an empty bar", () => {
  const view = signView(status({ level: "none", percent: null }));
  assert.equal(view.key, "none");
  assert.equal(view.percent, null);
  assert.equal(view.fill, 0);
});

test("odd figures stay inside the bar", () => {
  assert.equal(signView(status({ percent: 140 })).fill, 100);
  assert.equal(signView(status({ percent: -3 })).fill, 0);
  assert.equal(signView(status({ percent: 37.6 })).percent, 38);
  assert.equal(signView(status({ percent: "93" })).percent, null);
});

test("not answered yet: one blank row that claims nothing", () => {
  const [row] = signRows(undefined);
  assert.equal(row.key, null);
  assert.equal(row.percent, null);
});

test("an answer without the sign list means unknown, not healthy", () => {
  for (const data of [null, {}, { alerts: [] }, { alerts: [], devices: null }, { error: "Host validation failed" }]) {
    assert.deepEqual(
      signRows(data).map((row) => row.key),
      ["unavailable"],
    );
  }
});

test("no sign has reported yet", () => {
  assert.deepEqual(
    signRows({ devices: [] }).map((row) => row.key),
    ["never"],
  );
});

test("one row for each sign", () => {
  const rows = signRows({
    devices: [status(), status({ device: "uo-1f-door", kind: "low", level: "low", percent: 18 })],
  });
  assert.deepEqual(
    rows.map((row) => [row.device, row.key]),
    [
      ["uo-2f-door", "awake"],
      ["uo-1f-door", "low"],
    ],
  );
});
