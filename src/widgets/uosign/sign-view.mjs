// 一台牌子在小组件上怎么显示：说哪句话、用什么色调、电量条画多长。
// 输入是接口给的状态（utils/uosign/report.mjs 的 signStatusFor）。

const WARNINGS = {
  empty: { key: "empty", tone: "danger" },
  lost: { key: "lost", tone: "danger" },
  critical: { key: "critical", tone: "danger" },
  low: { key: "low", tone: "warn" },
};

// 这几种时候才写"最后通信时间"：牌子醒着、每分钟都在报的时候，那个时间就是现在，写出来只是多一行字。
const TIMED = ["nightSleep", "manualSleep", "quiet", "lost", "empty"];

const BLANK = {
  key: null,
  tone: "muted",
  percent: null,
  fill: 0,
  stale: false,
  timed: false,
  lastReportAt: null,
  device: null,
};

function timed(view) {
  return { ...view, timed: TIMED.includes(view.key) && Boolean(view.lastReportAt) };
}

export function signView(status) {
  if (!status) return { ...BLANK, key: "never" };

  const percent = Number.isFinite(status.percent) ? Math.min(Math.max(Math.round(status.percent), 0), 100) : null;
  const base = {
    ...BLANK,
    percent,
    fill: percent ?? 0,
    lastReportAt: status.lastReportAt ?? null,
    device: status.device,
  };

  // 和警示条同一个判断在先：电量有问题时，睡没睡、有没有消息都是次要的。
  const warning = WARNINGS[status.kind];
  // stale = 这个电量只是"最后一次听到时"的数，照样显示，但画淡。
  if (warning) return timed({ ...base, ...warning, stale: status.kind === "lost" });
  if (status.quiet) return timed({ ...base, key: "quiet", stale: true });
  if (status.level === "none") return { ...base, key: "none" };
  if (status.state === "night_sleep") return timed({ ...base, key: "nightSleep", tone: "calm" });
  if (status.state === "manual_sleep") return timed({ ...base, key: "manualSleep", tone: "calm" });
  return { ...base, key: "awake", tone: "ok" };
}

// 接口的回答 → 小组件要画的几行。
//   还没回答          : 一行空的（不写任何状态，免得闪一下"取不到"）
//   回答里没有 devices : 不知道 —— 不能显示成正常
//   一台都没报过      : 还没有通信
export function signRows(data) {
  if (data === undefined) return [BLANK];
  if (!Array.isArray(data?.devices)) return [{ ...BLANK, key: "unavailable" }];
  if (data.devices.length === 0) return [signView(null)];
  return data.devices.map(signView);
}
