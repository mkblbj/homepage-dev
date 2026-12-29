// 签到牌（门口的打刻ボード）每分钟报一次电量。这里做三件事：
// 判断一条上报合不合格，一条保存下来的记录现在该不该提醒，以及小组件上该显示成什么样。

export const SIGN_LEVELS = ["ok", "low", "critical", "empty", "none"];
export const SIGN_STATES = ["awake", "night_sleep", "manual_sleep", "empty_sleep"];

export const DEVICE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;
// 牌子承诺的"最迟多久再报"不该超过一周；再长就等于永远不会被判成失联。
const MAX_NEXT_REPORT_S = 7 * 24 * 60 * 60;

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function numberOrNull(value, min, max) {
  if (value === null || value === undefined) return { ok: true, value: null };
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) return { ok: false };
  return { ok: true, value };
}

// 合格返回整理好的上报，不合格返回 null。
export function normalizeSignReport(body) {
  if (!isPlainObject(body)) return null;

  const { device, level, state } = body;
  if (typeof device !== "string" || !DEVICE_PATTERN.test(device)) return null;
  if (!SIGN_LEVELS.includes(level)) return null;
  if (!SIGN_STATES.includes(state)) return null;

  const percent = numberOrNull(body.percent, 0, 100);
  const mv = numberOrNull(body.mv, 0, 10000);
  if (!percent.ok || !mv.ok) return null;

  // next_report_s 必须写明：漏写会让"失联"判断悄悄失效，所以不当成 null 放过。
  if (!("next_report_s" in body)) return null;
  const nextReport = numberOrNull(body.next_report_s, 1, MAX_NEXT_REPORT_S);
  if (!nextReport.ok) return null;

  return {
    device,
    level,
    percent: percent.value === null ? null : Math.round(percent.value),
    mv: mv.value === null ? null : Math.round(mv.value),
    state,
    next_report_s: nextReport.value,
  };
}

function isTime(value) {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

// 这条上报本身算不算"电量有问题"（少、快没、已没）。
export function isSignAlerting(report) {
  return ["low", "critical", "empty"].includes(report.level) || report.state === "empty_sleep";
}

// 保存下来的记录 = 上报 + 主页自己记的收到时间 + 这一轮电量问题从什么时候开始（since）。
// since 在回到正常之前不变：low 和 critical 之间来回跳，也算同一轮。
export function normalizeSignRecord(value) {
  const report = normalizeSignReport(value);
  if (!report) return null;
  if (!isTime(value.receivedAt)) return null;

  const since = isSignAlerting(report) ? (isTime(value.since) ? value.since : value.receivedAt) : null;
  return { ...report, receivedAt: value.receivedAt, since };
}

// 这条记录现在该提醒什么。不提醒返回 null。
//   low / critical : 电量少
//   empty          : 已经没电
//   lost           : 之前电量少，过了承诺时间还没再报 —— 可能已经没电
export function signAlertFor(record, nowMs) {
  if (!record) return null;

  const { level, state } = record;
  const base = {
    device: record.device,
    percent: record.percent,
    lastReportAt: record.receivedAt,
    since: record.since ?? record.receivedAt,
  };

  if (level === "empty" || state === "empty_sleep") return { ...base, kind: "empty" };
  if (level !== "low" && level !== "critical") return null;

  const promised = record.next_report_s;
  const overdue = promised !== null && nowMs - Date.parse(record.receivedAt) > promised * 1000;
  return { ...base, kind: overdue ? "lost" : level };
}

const SEVERITY = { low: 1, critical: 2, lost: 3, empty: 4 };

// 所有设备的提醒，最严重的排前面。
export function signAlertsFrom(devices, nowMs) {
  return Object.values(devices || {})
    .map((record) => signAlertFor(record, nowMs))
    .filter(Boolean)
    .sort((a, b) => SEVERITY[b.kind] - SEVERITY[a.kind] || a.device.localeCompare(b.device));
}

// 小组件用：这台牌子现在的样子。不含电压，也不含"下次什么时候报"。
//   kind  : 和警示条用同一个判断（low / critical / empty / lost），没有提醒时为 null
//   quiet : 过了牌子自己承诺的时间还没再报。电量正常时也会如实标出来，
//           但它只表示"好一阵没消息"，不等于没电 —— 警示条不会因此提醒。
export function signStatusFor(record, nowMs) {
  if (!record) return null;

  const promised = record.next_report_s;
  return {
    device: record.device,
    level: record.level,
    percent: record.percent,
    state: record.state,
    lastReportAt: record.receivedAt,
    kind: signAlertFor(record, nowMs)?.kind ?? null,
    quiet: promised !== null && nowMs - Date.parse(record.receivedAt) > promised * 1000,
  };
}

// 所有设备现在的样子，按设备名排。
export function signStatusesFrom(devices, nowMs) {
  return Object.values(devices || {})
    .map((record) => signStatusFor(record, nowMs))
    .filter(Boolean)
    .sort((a, b) => a.device.localeCompare(b.device));
}
