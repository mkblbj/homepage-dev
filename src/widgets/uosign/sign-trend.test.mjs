import assert from "node:assert/strict";
import test from "node:test";

import { trendModel } from "./sign-trend.mjs";

// 2026-12-29 10:00 日本时间（周二）。画的范围是 12/23 0:00 到 12/30 0:00（日本时间）。
const NOW = Date.parse("2026-12-29T01:00:00.000Z");
const FROM = Date.parse("2026-12-22T15:00:00.000Z");
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

test("seven day columns, the last one today", () => {
  const { days } = trendModel({ points: [], nowMs: NOW });

  assert.equal(days.length, 7);
  assert.equal(days[0].start, FROM);
  assert.equal(days[6].start, FROM + 6 * DAY);
  assert.deepEqual(
    days.map((day) => day.today),
    [false, false, false, false, false, false, true],
  );
});

test("time runs left to right across the seven days, charge runs bottom to top", () => {
  const { segments } = trendModel({
    points: [
      [FROM, 0],
      [FROM + 3.5 * DAY, 100],
    ],
    nowMs: NOW,
  });

  // 起点在最左、最下；3.5 天处在正中、最上。上下各留了 7 的边。
  // 两个点隔了三天半，中间不连线，各自是一个点。
  assert.equal(segments.length, 2);
  assert.equal(segments[0].line, "M0 93h0.01");
  assert.equal(segments[1].line, "M500 7h0.01");
});

test("the low band sits at the bottom quarter, exactly where a 25% reading is drawn", () => {
  const model = trendModel({ points: [[NOW - HOUR, 25]], nowMs: NOW });

  assert.deepEqual(model.low, { top: 71.5, height: 21.5 });
  assert.equal(model.end.top, model.low.top);
});

test("readings close together are joined into one line with a filled area under it", () => {
  const { segments } = trendModel({
    points: [
      [FROM + 6 * DAY, 80],
      [FROM + 6 * DAY + 6 * HOUR, 70],
    ],
    nowMs: NOW,
  });

  assert.equal(segments.length, 1);
  assert.match(segments[0].line, /^M857\.1 24\.2L892\.9 32\.8$/);
  assert.match(segments[0].area, /L892\.9 100L857\.1 100Z$/);
});

test("a night's sleep is bridged, a longer silence breaks the line", () => {
  const evening = FROM + 2 * DAY + 19 * HOUR;
  const bridged = trendModel({
    points: [
      [evening, 60],
      [evening + 13 * HOUR, 58],
    ],
    nowMs: NOW,
  });
  assert.equal(bridged.segments.length, 1);

  const broken = trendModel({
    points: [
      [evening, 60],
      [evening + 40 * HOUR, 55],
    ],
    nowMs: NOW,
  });
  assert.equal(broken.segments.length, 2);
});

test("the line is drawn up to the figure the card shows right now", () => {
  const model = trendModel({
    points: [[NOW - 2 * HOUR, 90]],
    nowMs: NOW,
    current: { atMs: NOW - 60 * 1000, percent: 88 },
  });

  assert.equal(model.segments.length, 1);
  assert.match(model.segments[0].line, /L[\d.]+ [\d.]+$/);
  // 6 天 + 10 小时差一分钟，在 7 天里约 91.7%
  assert.equal(model.end.left, 91.7);
  assert.equal(model.end.top, 17.3);
});

test("a sign that stopped reporting: the line ends where it was last heard, not at now", () => {
  const model = trendModel({
    points: [[NOW - 30 * HOUR, 40]],
    nowMs: NOW,
    current: { atMs: NOW - 30 * HOUR, percent: 40 },
  });

  assert.equal(model.segments.length, 1);
  assert.ok(model.end.left < 75, `${model.end.left}`);
});

test("nothing recorded and nothing known: an empty grid, no line and no dot", () => {
  for (const input of [
    { points: [], nowMs: NOW },
    { points: null, nowMs: NOW, current: null },
    { points: undefined, nowMs: NOW, current: { atMs: NOW, percent: null } },
  ]) {
    const model = trendModel(input);
    assert.deepEqual(model.segments, []);
    assert.equal(model.end, null);
    assert.equal(model.days.length, 7);
  }
});

test("the first day after go-live: just today's figure as a dot", () => {
  const model = trendModel({ points: [], nowMs: NOW, current: { atMs: NOW, percent: 93 } });

  assert.equal(model.segments.length, 1);
  assert.equal(model.segments[0].area, null);
  assert.deepEqual(model.end, { left: 91.7, top: 13 });
});

test("points outside the seven days, from the future, or broken are left out", () => {
  const model = trendModel({
    points: [[FROM - HOUR, 50], [NOW + HOUR, 50], ["x", 1], null, [NOW - HOUR, 77]],
    nowMs: NOW,
  });

  assert.equal(model.segments.length, 1);
  assert.equal(model.segments[0].area, null);
});
