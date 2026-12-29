// 走势按日本时间的"日历上的一天"来分格。日本没有夏令时，所以直接加 9 小时算。
// 这个文件服务器和页面都要用，不能碰文件系统。

export const HISTORY_DAYS = 7;
export const DAY_MS = 24 * 60 * 60 * 1000;
const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

// 这一刻所在的那一天，在日本时间 0 点是什么时候。
export function jstDayStart(ms) {
  return Math.floor((ms + JST_OFFSET_MS) / DAY_MS) * DAY_MS - JST_OFFSET_MS;
}

// 走势画的范围：连今天在内的 7 个整天。from = 6 天前的 0 点，to = 今天结束（明天 0 点）。
export function historyWindow(nowMs) {
  const today = jstDayStart(nowMs);
  return { from: today - (HISTORY_DAYS - 1) * DAY_MS, to: today + DAY_MS };
}
