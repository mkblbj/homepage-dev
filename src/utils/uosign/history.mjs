import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

import { DAY_MS, HISTORY_DAYS, historyWindow } from "./days.mjs";
import { DEVICE_PATTERN } from "./report.mjs";

// 电量走势：给小组件画"最近 7 天"用，和提醒无关。
// 这份记录坏了、写不进去，都不能影响提醒，所以单独放一个文件；读的时候坏掉的点直接丢掉。

// 半小时留一个点：一周三百多个点，画一条线足够，文件也只有几 KB。
const BUCKET_MS = 30 * 60 * 1000;
// 多留一天，日历上的 7 天才画得满。
const KEEP_MS = (HISTORY_DAYS + 1) * DAY_MS;
const MAX_DEVICES = 16;

// 一个点 = [什么时候（毫秒）, 电量百分比]
function isPoint(value) {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    Number.isFinite(value[0]) &&
    value[0] > 0 &&
    Number.isFinite(value[1]) &&
    value[1] >= 0 &&
    value[1] <= 100
  );
}

// 往一台牌子的走势里记一次电量。返回 { points, changed }：没变化就不用写文件。
//   - 同一个半小时里只留最新的那个数；数没变就什么都不动
//   - 太旧的点、时间比现在还晚的点（时钟被调过）顺手丢掉
//   - 没有电量可记（没装电池）时不加点
export function addHistoryPoint(points, percent, atMs) {
  const given = Array.isArray(points) ? points : [];
  const kept = given.filter((point) => isPoint(point) && point[0] > atMs - KEEP_MS && point[0] <= atMs);
  const pruned = kept.length !== given.length;

  if (!Number.isFinite(percent)) return { points: kept, changed: pruned };
  const value = Math.min(Math.max(Math.round(percent), 0), 100);

  const last = kept[kept.length - 1];
  if (last && Math.floor(last[0] / BUCKET_MS) === Math.floor(atMs / BUCKET_MS)) {
    if (last[1] === value) return { points: kept, changed: pruned };
    kept[kept.length - 1] = [atMs, value];
    return { points: kept, changed: true };
  }

  kept.push([atMs, value]);
  return { points: kept, changed: true };
}

// 读走势。文件不存在 = 还没记过（正常）；整个读不出 = ok:false。个别坏掉的点或设备直接略过。
export function readSignHistory(filePath) {
  if (!existsSync(filePath)) return { ok: true, devices: {} };

  try {
    const source = JSON.parse(readFileSync(filePath, "utf8"))?.devices;
    if (!source || typeof source !== "object" || Array.isArray(source)) {
      return { ok: false, error: "devices missing" };
    }

    const devices = {};
    for (const [device, points] of Object.entries(source)) {
      if (!DEVICE_PATTERN.test(device) || !Array.isArray(points)) continue;
      devices[device] = points.filter(isPoint).sort((a, b) => a[0] - b[0]);
    }
    return { ok: true, devices };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

// 记一次电量。返回 { changed, recovered }：recovered 表示原文件是坏的、已重写。
export function saveSignHistoryPoint(filePath, device, percent, atMs) {
  const current = readSignHistory(filePath);
  const devices = current.ok ? current.devices : {};

  if (!(device in devices) && Object.keys(devices).length >= MAX_DEVICES) {
    return { changed: false, recovered: false };
  }

  const { points, changed } = addHistoryPoint(devices[device], percent, atMs);
  if (!changed && current.ok) return { changed: false, recovered: false };
  devices[device] = points;

  // 先写临时文件再改名：写到一半断电，原文件也不会坏。
  mkdirSync(dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.tmp`;
  writeFileSync(tmpPath, JSON.stringify({ devices }), "utf8");
  renameSync(tmpPath, filePath);

  return { changed: true, recovered: !current.ok };
}

// 给小组件的那一段：只要画得到的 7 天。
export function signHistoryFor(devices, nowMs) {
  const { from } = historyWindow(nowMs);
  return Object.fromEntries(
    Object.entries(devices || {}).map(([device, points]) => [
      device,
      points.filter((point) => point[0] >= from && point[0] <= nowMs),
    ]),
  );
}
