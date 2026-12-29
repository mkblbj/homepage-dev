/*
 * uosign — 打刻ボード（门口签到牌）的电量卡片。
 *
 * 数据和顶部警示条是同一份（/api/uosign/status），判断也是同一套，
 * 所以卡片和警示条不会说出两种话。版式跟着上面的お掃除ロボット卡片走：
 * 左边一块图（同样 88px 宽，两张卡片的文字才对得齐），旁边一行大字加一行小字。
 *
 * 右边是最近 7 天的电量走势（/api/uosign/history，半小时一个点），一格一天，最右一格是今天。
 *
 * 这里守的规矩——不要"简化"掉：
 *   - 不知道就是"—"，不画成正常，也不画成 0%。
 *   - 牌子好一阵没消息时，最后那个电量照样显示，但画淡，并写明最后通信时间。
 *   - 走势只是附带的：读不到就不画，卡片其余部分照常。线只画到最后一次听到牌子的时候，不往"现在"硬拉。
 */
import classNames from "classnames";
import { formatLastReport } from "components/sign-battery-alert";
import { useTranslation } from "next-i18next/pages";
import useSWR from "swr";

import { TREND_HEIGHT, TREND_WIDTH, trendModel } from "./sign-trend.mjs";
import { signRows } from "./sign-view.mjs";

const NS = "uosign.widget";
const STATUS_URL = "/api/uosign/status";
const REFRESH_MS = 30 * 1000;
const HISTORY_URL = "/api/uosign/history";
// 走势半小时才多一个点，不用问得那么勤
const HISTORY_REFRESH_MS = 5 * 60 * 1000;
const TIME_ZONE = "Asia/Tokyo";
const DASH = "—";
// 只剩一点电时也要看得见那一小条
const SLIVER = 7;

const TEXT = "text-theme-800 dark:text-theme-100";
const MUTED = "text-theme-600 dark:text-theme-300";

// 和お掃除ロボット卡片同一组颜色
const ACCENT = "#5eead4";
const AMBER = "#fcd34d";
const ROSE = "#fb7185";
const CALM = "#cbd5e1";
const GREY = "#94a3b8";

const TONES = {
  ok: { bar: ACCENT, mark: ACCENT, text: "" },
  // 睡着的牌子电量并没有问题：电量照常，只有状态标记是安静的
  calm: { bar: ACCENT, mark: CALM, text: "" },
  warn: { bar: AMBER, mark: AMBER, text: "text-amber-700 dark:text-amber-300" },
  danger: { bar: ROSE, mark: ROSE, text: "text-rose-600 dark:text-rose-300" },
  muted: { bar: GREY, mark: GREY, text: "" },
};

const SLEEPING = ["nightSleep", "manualSleep"];

function Moon({ color }) {
  return (
    <svg
      viewBox="0 0 20 20"
      className="h-3.5 w-3.5 shrink-0"
      fill="none"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M16 11.6A6.6 6.6 0 0 1 8.4 4a6.6 6.6 0 1 0 7.6 7.6z" />
    </svg>
  );
}

function BatteryArt({ fill, color, stale }) {
  const width = fill > 0 ? Math.max(fill, SLIVER) : 0;

  return (
    <div className="flex h-14 w-[88px] shrink-0 items-center justify-center rounded-md bg-black/15" aria-hidden="true">
      <div className="h-7 w-[58px] rounded-[7px] border-2 border-theme-500/70 p-[2px] dark:border-theme-300/70">
        <div className="relative h-full overflow-hidden rounded-[3px]">
          <span
            data-sign-fill
            data-percent={fill}
            className={classNames(
              "absolute inset-y-0 left-0 rounded-[3px] transition-[width] duration-500",
              stale && "opacity-40",
            )}
            style={{ width: `${width}%`, backgroundColor: color }}
          />
        </div>
      </div>
      <div className="h-2.5 w-[3px] rounded-r-sm bg-theme-500/70 dark:bg-theme-300/70" />
    </div>
  );
}

// 最近 7 天的走势：七格，一格一天，线停在最后一次听到牌子的地方，那里有个小圆点。
function Trend({ points, nowMs, view, tone, label, locale }) {
  const heardAt = Date.parse(view.lastReportAt);
  const current = view.percent !== null && Number.isFinite(heardAt) ? { atMs: heardAt, percent: view.percent } : null;
  // 电量每 30 秒问一次，走势 5 分钟才问一次：以两者里较新的时间为"现在"
  const model = trendModel({ points, nowMs: Math.max(nowMs, current?.atMs ?? 0), current });
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: TIME_ZONE });

  return (
    <div data-sign-trend role="img" aria-label={label} className="relative h-16 min-w-[260px] flex-1">
      <div className="absolute inset-x-0 top-0 h-[50px] border-b border-theme-500/25">
        <span
          className="absolute inset-x-0 bg-amber-400/10"
          style={{ top: `${model.low.top}%`, height: `${model.low.height}%` }}
        />
        {model.days.map(
          (day, index) =>
            index > 0 && (
              <span
                key={day.start}
                className="absolute inset-y-0 w-px bg-theme-500/25"
                style={{ left: `${(index / model.days.length) * 100}%` }}
              />
            ),
        )}
        <svg
          viewBox={`0 0 ${TREND_WIDTH} ${TREND_HEIGHT}`}
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full overflow-visible"
          aria-hidden="true"
        >
          {model.segments.map(
            (segment) => segment.area && <path key={segment.area} d={segment.area} fill={ACCENT} fillOpacity={0.1} />,
          )}
          {model.segments.map((segment) => (
            <path
              key={segment.line}
              data-sign-trend-line
              d={segment.line}
              fill="none"
              stroke={ACCENT}
              strokeWidth={1.75}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
        {model.end && (
          <span
            data-sign-trend-end
            className="absolute h-[7px] w-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              left: `${model.end.left}%`,
              top: `${model.end.top}%`,
              backgroundColor: tone.mark,
              boxShadow: `0 0 0 3px ${tone.mark}33`,
            }}
          />
        )}
      </div>
      <div className="absolute inset-x-0 bottom-0 flex" aria-hidden="true">
        {model.days.map((day) => (
          <span
            key={day.start}
            className={classNames("flex-1 text-center text-[10px] leading-[14px]", day.today ? "font-semibold" : MUTED)}
          >
            {weekday.format(day.start)}
          </span>
        ))}
      </div>
    </div>
  );
}

function Sign({ view, named, history, locale, t }) {
  const tone = TONES[view.tone];
  const lastReport = view.timed ? formatLastReport(view.lastReportAt) : "";

  return (
    <div data-sign-row={view.key ?? "loading"} className="flex w-full flex-wrap items-center gap-x-6 gap-y-3">
      <BatteryArt fill={view.fill} color={tone.bar} stale={view.stale} />

      <div className="flex min-w-[180px] flex-1 flex-col lg:w-[300px] lg:flex-none">
        <div className="flex items-center gap-2.5">
          <span
            className={classNames(
              "text-2xl font-bold leading-[30px] tracking-wide tabular-nums",
              view.stale ? "opacity-50" : tone.text,
            )}
          >
            <span data-sign-percent>{view.percent ?? DASH}</span>
            {view.percent !== null && <span className="ml-0.5 text-sm font-semibold">%</span>}
          </span>
          {named && (
            <span
              className={classNames(
                "rounded-full border border-theme-500/30 px-2 py-px text-[11px] font-semibold tracking-wide",
                MUTED,
              )}
            >
              {view.device}
            </span>
          )}
        </div>

        {view.key && (
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] leading-5">
            {SLEEPING.includes(view.key) ? (
              <Moon color={tone.mark} />
            ) : (
              <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: tone.mark }} />
            )}
            <span data-sign-state className={tone.text || MUTED}>
              {t(`${NS}.state.${view.key}`)}
            </span>
            {lastReport && (
              <>
                <span aria-hidden="true" className={MUTED}>
                  ·
                </span>
                <span data-sign-time className={classNames("tabular-nums", MUTED)}>
                  {t("uosign.lastReport", { time: lastReport })}
                </span>
              </>
            )}
          </p>
        )}
      </div>

      {history && view.device && (
        <>
          <div aria-hidden="true" className="hidden h-14 w-px shrink-0 bg-theme-500/20 lg:block" />
          <Trend
            points={history.devices[view.device]}
            nowMs={history.now}
            view={view}
            tone={tone}
            label={t(`${NS}.trend`)}
            locale={locale}
          />
        </>
      )}
    </div>
  );
}

// 走势的回答能不能用：要有服务器的"现在"，和按设备分好的点。
function usableHistory(data) {
  const devices = data?.devices;
  if (!devices || typeof devices !== "object" || Array.isArray(devices) || !Number.isFinite(data.now)) return null;
  return data;
}

export default function Component() {
  const { t, i18n } = useTranslation("common");
  const { data, error } = useSWR(STATUS_URL, { refreshInterval: REFRESH_MS });
  const { data: historyData, error: historyError } = useSWR(HISTORY_URL, { refreshInterval: HISTORY_REFRESH_MS });

  // 问不到 = 不知道。上一次的回答再新，也不当成现在的状态。
  const rows = signRows(error ? null : data);
  const history = historyError ? null : usableHistory(historyData);

  return (
    <div className={classNames("relative flex w-full flex-col gap-y-3 px-2 pb-2 pt-1", TEXT)}>
      {rows.map((view, index) => (
        <Sign
          key={view.device ?? index}
          view={view}
          named={rows.length > 1}
          history={history}
          locale={i18n?.language}
          t={t}
        />
      ))}
    </div>
  );
}
