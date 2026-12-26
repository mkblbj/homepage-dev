import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { readSignStore, saveSignReport } from "./store.mjs";

const report = {
  device: "uo-2f-door",
  level: "low",
  percent: 18,
  mv: 3540,
  state: "awake",
  next_report_s: 180,
};

function withDir(run) {
  const dir = mkdtempSync(join(tmpdir(), "uosign-"));
  try {
    run(join(dir, "uosign-status.json"), dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("never reported: an empty store, and that is fine", () => {
  withDir((file) => {
    assert.deepEqual(readSignStore(file), { ok: true, devices: {} });
  });
});

test("a saved report comes back with the homepage's own receive time", () => {
  withDir((file, dir) => {
    const receivedAt = Date.parse("2026-12-26T05:00:00.000Z");
    const { record, previous, recovered } = saveSignReport(file, { ...report, receivedAt: "sign clock" }, receivedAt);

    assert.equal(previous, null);
    assert.equal(recovered, false);
    assert.equal(record.receivedAt, "2026-12-26T05:00:00.000Z");
    assert.deepEqual(readSignStore(file), { ok: true, devices: { "uo-2f-door": record } });
    assert.deepEqual(readdirSync(dir), ["uosign-status.json"]);
  });
});

test("only the latest report of each sign is kept", () => {
  withDir((file) => {
    saveSignReport(file, report, 1000);
    const second = saveSignReport(file, { ...report, level: "ok", percent: 80 }, 2000);
    saveSignReport(file, { ...report, device: "uo-1f-door" }, 3000);

    assert.equal(second.previous.level, "low");
    const { devices } = readSignStore(file);
    assert.deepEqual(Object.keys(devices).sort(), ["uo-1f-door", "uo-2f-door"]);
    assert.equal(devices["uo-2f-door"].level, "ok");
  });
});

test("one round of battery trouble keeps its start time until the sign is back to normal", () => {
  withDir((file) => {
    const iso = (ms) => new Date(ms).toISOString();

    assert.equal(saveSignReport(file, { ...report, level: "ok" }, 1000).record.since, null);
    assert.equal(saveSignReport(file, report, 2000).record.since, iso(2000));
    assert.equal(saveSignReport(file, { ...report, level: "critical" }, 3000).record.since, iso(2000));
    assert.equal(saveSignReport(file, report, 4000).record.since, iso(2000));
    assert.equal(
      saveSignReport(file, { ...report, level: "empty", state: "empty_sleep", next_report_s: null }, 5000).record.since,
      iso(2000),
    );
    assert.equal(saveSignReport(file, { ...report, level: "ok" }, 6000).record.since, null);
    assert.equal(saveSignReport(file, report, 7000).record.since, iso(7000));
    assert.equal(readSignStore(file).devices["uo-2f-door"].since, iso(7000));
  });
});

test("a damaged file is reported as unreadable, never as an empty store", () => {
  withDir((file) => {
    for (const content of ["{ not json", "[]", JSON.stringify({ devices: { x: { level: "ok" } } })]) {
      writeFileSync(file, content, "utf8");
      assert.equal(readSignStore(file).ok, false, content);
    }
  });
});

test("the next report rewrites a damaged file", () => {
  withDir((file) => {
    writeFileSync(file, "{ not json", "utf8");
    const { recovered } = saveSignReport(file, report, 1000);

    assert.equal(recovered, true);
    assert.equal(JSON.parse(readFileSync(file, "utf8")).devices["uo-2f-door"].level, "low");
  });
});

test("a report that breaks the agreement is not saved", () => {
  withDir((file) => {
    assert.throws(() => saveSignReport(file, { ...report, level: "full" }, 1000));
    assert.deepEqual(readSignStore(file), { ok: true, devices: {} });
  });
});
