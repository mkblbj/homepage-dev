import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { DAY_MS, historyWindow, jstDayStart } from "./days.mjs";
import { addHistoryPoint, readSignHistory, saveSignHistoryPoint, signHistoryFor } from "./history.mjs";

// 2026-12-29 10:00 日本时间（周二）
const NOW = Date.parse("2026-12-29T01:00:00.000Z");
const MINUTE = 60 * 1000;

function withDir(run) {
  const dir = mkdtempSync(join(tmpdir(), "uosign-history-"));
  try {
    run(join(dir, "uosign-history.json"), dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("a day starts at midnight in Japan, whatever the server's own clock zone", () => {
  assert.equal(new Date(jstDayStart(NOW)).toISOString(), "2026-12-28T15:00:00.000Z");
  assert.equal(jstDayStart(Date.parse("2026-12-28T15:00:00.000Z")), Date.parse("2026-12-28T15:00:00.000Z"));
  assert.equal(jstDayStart(Date.parse("2026-12-28T14:59:59.999Z")), Date.parse("2026-12-27T15:00:00.000Z"));
});

test("the trend covers seven whole calendar days, today included", () => {
  const { from, to } = historyWindow(NOW);
  assert.equal(new Date(from).toISOString(), "2026-12-22T15:00:00.000Z");
  assert.equal(new Date(to).toISOString(), "2026-12-29T15:00:00.000Z");
  assert.equal(to - from, 7 * DAY_MS);
});

test("the first reading starts the trend", () => {
  assert.deepEqual(addHistoryPoint(undefined, 93, NOW), { points: [[NOW, 93]], changed: true });
});

test("within the same half hour only the newest figure is kept, and an unchanged one changes nothing", () => {
  const first = addHistoryPoint([], 93, NOW).points;

  assert.deepEqual(addHistoryPoint(first, 93, NOW + MINUTE), { points: [[NOW, 93]], changed: false });
  assert.deepEqual(addHistoryPoint(first, 92, NOW + 2 * MINUTE), { points: [[NOW + 2 * MINUTE, 92]], changed: true });
});

test("a new half hour adds a point even when the figure is the same", () => {
  const first = addHistoryPoint([], 93, NOW).points;
  const next = addHistoryPoint(first, 93, NOW + 30 * MINUTE);

  assert.equal(next.changed, true);
  assert.deepEqual(next.points, [
    [NOW, 93],
    [NOW + 30 * MINUTE, 93],
  ]);
});

test("a week of reports once a minute stays a few hundred points", () => {
  let points = [];
  for (let minute = 0; minute <= 7 * 24 * 60; minute += 1) {
    points = addHistoryPoint(points, 100 - Math.floor(minute / 150), NOW + minute * MINUTE).points;
  }
  assert.ok(points.length <= 7 * 48 + 1, `${points.length} points`);
  assert.ok(points.length >= 7 * 48 - 1, `${points.length} points`);
});

test("points older than the kept days fall away, as do points from the future and broken ones", () => {
  const old = [NOW - 9 * DAY_MS, 40];
  const kept = [NOW - 2 * DAY_MS, 60];
  const future = [NOW + DAY_MS, 80];
  const result = addHistoryPoint([old, kept, future, ["x", 1], [NOW - MINUTE, 140], null], 55, NOW);

  assert.deepEqual(result.points, [kept, [NOW, 55]]);
  assert.equal(result.changed, true);
});

test("no battery fitted: nothing to add, and nothing to write", () => {
  const points = [[NOW - 40 * MINUTE, 70]];
  assert.deepEqual(addHistoryPoint(points, null, NOW), { points, changed: false });
});

test("odd figures are kept inside 0 to 100", () => {
  assert.deepEqual(addHistoryPoint([], 37.6, NOW).points, [[NOW, 38]]);
  assert.deepEqual(addHistoryPoint([], 140, NOW).points, [[NOW, 100]]);
});

test("never recorded: an empty trend, and that is fine", () => {
  withDir((file) => {
    assert.deepEqual(readSignHistory(file), { ok: true, devices: {} });
  });
});

test("readings are saved, survive a reopen, and leave no temporary file behind", () => {
  withDir((file, dir) => {
    assert.deepEqual(saveSignHistoryPoint(file, "uo-2f-door", 93, NOW), { changed: true, recovered: false });
    assert.deepEqual(saveSignHistoryPoint(file, "uo-2f-door", 91, NOW + 31 * MINUTE), {
      changed: true,
      recovered: false,
    });

    assert.deepEqual(readSignHistory(file).devices["uo-2f-door"], [
      [NOW, 93],
      [NOW + 31 * MINUTE, 91],
    ]);
    assert.deepEqual(readdirSync(dir), ["uosign-history.json"]);
  });
});

test("an unchanged reading does not rewrite the file", () => {
  withDir((file) => {
    saveSignHistoryPoint(file, "uo-2f-door", 93, NOW);
    const before = readFileSync(file, "utf8");

    assert.deepEqual(saveSignHistoryPoint(file, "uo-2f-door", 93, NOW + MINUTE), { changed: false, recovered: false });
    assert.equal(readFileSync(file, "utf8"), before);
  });
});

test("a damaged file is reported as unreadable, then replaced by the next reading", () => {
  withDir((file) => {
    writeFileSync(file, "{ not json", "utf8");
    assert.equal(readSignHistory(file).ok, false);

    assert.deepEqual(saveSignHistoryPoint(file, "uo-2f-door", 93, NOW), { changed: true, recovered: true });
    assert.deepEqual(readSignHistory(file), { ok: true, devices: { "uo-2f-door": [[NOW, 93]] } });
  });
});

test("broken points and odd device names in the file are skipped, the rest is used", () => {
  withDir((file) => {
    writeFileSync(
      file,
      JSON.stringify({
        devices: {
          "uo-2f-door": [[NOW, 80], "junk", [NOW - MINUTE, 81], [NOW, 300]],
          "../etc": [[NOW, 50]],
          "uo-1f-door": "junk",
        },
      }),
      "utf8",
    );

    assert.deepEqual(readSignHistory(file), {
      ok: true,
      devices: {
        "uo-2f-door": [
          [NOW - MINUTE, 81],
          [NOW, 80],
        ],
      },
    });
  });
});

test("no more signs are tracked than the homepage accepts", () => {
  withDir((file) => {
    for (let index = 0; index < 16; index += 1) saveSignHistoryPoint(file, `sign-${index}`, 50, NOW);

    assert.deepEqual(saveSignHistoryPoint(file, "sign-extra", 50, NOW), { changed: false, recovered: false });
    assert.equal(Object.keys(readSignHistory(file).devices).length, 16);
    assert.equal(saveSignHistoryPoint(file, "sign-3", 49, NOW + MINUTE).changed, true);
  });
});

test("the card gets only the seven days it draws", () => {
  const { from } = historyWindow(NOW);
  const devices = {
    "uo-2f-door": [
      [from - MINUTE, 10],
      [from, 20],
      [NOW - MINUTE, 30],
      [NOW + MINUTE, 40],
    ],
  };

  assert.deepEqual(signHistoryFor(devices, NOW), {
    "uo-2f-door": [
      [from, 20],
      [NOW - MINUTE, 30],
    ],
  });
  assert.deepEqual(signHistoryFor(undefined, NOW), {});
});
