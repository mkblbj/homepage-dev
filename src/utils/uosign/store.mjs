import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

import { isSignAlerting, normalizeSignRecord, normalizeSignReport } from "./report.mjs";

// 只留每台设备最新的一条。设备数设个上限，免得口令外泄时文件被写大。
const MAX_DEVICES = 16;

// 读保存的状态。文件不存在 = 从未上报过（正常）；读不出或内容坏了 = ok:false，
// 由调用方决定怎么办——不能把"读不出"当成"一切正常"。
export function readSignStore(filePath) {
  if (!existsSync(filePath)) return { ok: true, devices: {} };

  try {
    const parsed = JSON.parse(readFileSync(filePath, "utf8"));
    const source = parsed?.devices;
    if (!source || typeof source !== "object" || Array.isArray(source)) {
      return { ok: false, error: "devices missing" };
    }

    const devices = {};
    for (const [device, value] of Object.entries(source)) {
      const record = normalizeSignRecord(value);
      if (!record || record.device !== device) {
        return { ok: false, error: `bad record for ${device}` };
      }
      devices[device] = record;
    }
    return { ok: true, devices };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

// 存一条上报，收到的时间由主页给。返回 { record, previous, recovered }：
// previous 是这台设备上一条记录（没有则 null），recovered 表示原文件是坏的、已重写。
export function saveSignReport(filePath, value, receivedAt) {
  const report = normalizeSignReport(value);
  if (!report) throw new Error("Invalid sign report");

  const current = readSignStore(filePath);
  const devices = current.ok ? current.devices : {};
  const previous = devices[report.device] ?? null;

  if (!previous && Object.keys(devices).length >= MAX_DEVICES) {
    throw new Error("Too many sign devices");
  }

  // 这一轮电量问题的起点：上一条已经在提醒就沿用，否则从这一条算起；正常时没有起点。
  const receivedIso = new Date(receivedAt).toISOString();
  const since = isSignAlerting(report) ? (previous?.since ?? receivedIso) : null;
  const record = { ...report, receivedAt: receivedIso, since };
  devices[report.device] = record;

  // 先写临时文件再改名：写到一半断电，原文件也不会坏。
  mkdirSync(dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.tmp`;
  writeFileSync(tmpPath, JSON.stringify({ devices }, null, 2), "utf8");
  renameSync(tmpPath, filePath);

  return { record, previous, recovered: !current.ok };
}
