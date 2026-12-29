// 最近 7 天的电量走势，算成画图要用的坐标。画布固定是 1000 × 100，页面再把它横向拉开。
// （相对路径是有意的：这个文件也要直接被 node --test 读。）
import { DAY_MS, HISTORY_DAYS, historyWindow } from "../../utils/uosign/days.mjs";

export const TREND_WIDTH = 1000;
export const TREND_HEIGHT = 100;
// 上下各留一点边，100% 和 0% 的线才不会被切掉一半。
const TOP = 7;
const BOTTOM = 93;

// 隔了这么久没有点，线就断开。牌子一夜休眠最长约 13 小时，那种还连着画；
// 停得更久（放假关机、坏了）就不硬连成一条斜线。
const GAP_MS = 16 * 60 * 60 * 1000;

// 牌子从这里往下开始报"电量少"。走势图底部那条淡黄色的带子就是这个范围，
// 线掉进去 = 该充电了；有了它，不标刻度也看得出线的高低。
const LOW_PERCENT = 25;

const round = (value) => Math.round(value * 10) / 10;

function isPoint(point) {
  return Array.isArray(point) && Number.isFinite(point[0]) && Number.isFinite(point[1]);
}

// points  : 接口给的 [[毫秒, 电量], …]
// nowMs   : 现在（服务器的钟）
// current : 卡片上此刻的电量 { atMs, percent }。走势半小时才记一个点，线要接到它这里才算画到"现在"。
export function trendModel({ points, nowMs, current }) {
  const { from, to } = historyWindow(nowMs);
  const x = (ms) => round(((ms - from) / (to - from)) * TREND_WIDTH);
  const y = (percent) => round(BOTTOM - (Math.min(Math.max(percent, 0), 100) / 100) * (BOTTOM - TOP));

  let series = (Array.isArray(points) ? points : [])
    .filter((point) => isPoint(point) && point[0] >= from && point[0] <= nowMs)
    .sort((a, b) => a[0] - b[0]);

  if (current && Number.isFinite(current.percent) && Number.isFinite(current.atMs)) {
    const last = series[series.length - 1];
    if (current.atMs >= from && current.atMs <= nowMs && (!last || current.atMs > last[0])) {
      series = [...series, [current.atMs, current.percent]];
    }
  }

  const runs = [];
  for (const point of series) {
    const run = runs[runs.length - 1];
    if (run && point[0] - run[run.length - 1][0] <= GAP_MS) run.push(point);
    else runs.push([point]);
  }

  const segments = runs.map((run) => {
    const coords = run.map(([ms, percent]) => `${x(ms)} ${y(percent)}`);
    // 孤零零的一个点：画一段极短的线，圆头的笔触会让它显示成一个点
    if (coords.length === 1) return { line: `M${coords[0]}h0.01`, area: null };
    return {
      line: `M${coords.join("L")}`,
      area: `M${coords.join("L")}L${x(run[run.length - 1][0])} ${TREND_HEIGHT}L${x(run[0][0])} ${TREND_HEIGHT}Z`,
    };
  });

  const last = series[series.length - 1];
  return {
    days: Array.from({ length: HISTORY_DAYS }, (_, index) => ({
      start: from + index * DAY_MS,
      today: index === HISTORY_DAYS - 1,
    })),
    segments,
    // 线的终点，按百分比给，页面用它摆那个小圆点
    end: last ? { left: round(x(last[0]) / 10), top: round(y(last[1])) } : null,
    // "电量少"的范围，同样按百分比给
    low: { top: y(LOW_PERCENT), height: round(y(0) - y(LOW_PERCENT)) },
  };
}
