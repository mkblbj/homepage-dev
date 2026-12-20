import classNames from "classnames";
import { useTranslation } from "next-i18next/pages";
import { useEffect, useRef, useState } from "react";
import { LuChevronDown, LuCirclePause, LuGauge, LuRefreshCw, LuTriangleAlert } from "react-icons/lu";
import useSWR from "swr";

import {
  barWidth,
  formatClock,
  formatDay,
  formatPercent,
  formatResetTime,
  formatTokens,
  formatUsd,
  leadAccount,
  minutesSince,
  timeLeft,
  TONE_CLASSES,
  toneFor,
} from "./format";

const TEXT = {
  primary: "text-theme-800 dark:text-theme-100",
  secondary: "text-theme-700 dark:text-theme-300",
  muted: "text-theme-600 dark:text-theme-400",
};

// The app-wide fetcher turns a 502 into data; this one throws, so SWR keeps the last good
// numbers on screen (marked stale) when CPR is unreachable.
async function fetchQuota(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`GPT quota ${res.status}`);
  return res.json();
}

function accountName(account, index, t) {
  return account.name ?? t("uogptquota.account", { n: index + 1 });
}

function percentLabel(account, t) {
  if (account.status === "error") return t("uogptquota.needsCheck");
  if (account.limitReached) return t("uogptquota.limit");
  return formatPercent(account.usedPercent);
}

function resetLabel(account, t, locale, timeZone) {
  const time = formatResetTime(account.resetAt, locale, timeZone);
  return account.limitReached ? t("uogptquota.recoversAt", { time }) : t("uogptquota.resetAt", { time });
}

function leftLabel(resetAt, now, t) {
  const left = timeLeft(resetAt, now);
  if (!left) return resetAt && now ? t("uogptquota.resetPending") : "";
  if (left.days > 0) return t("uogptquota.leftDays", { days: left.days, hours: left.hours });
  if (left.hours > 0) return t("uogptquota.leftHours", { hours: left.hours, minutes: left.minutes });
  return t("uogptquota.leftMinutes", { minutes: left.minutes });
}

function Bar({ account, stale, className }) {
  const tone = TONE_CLASSES[stale ? "muted" : toneFor(account)];
  return (
    <span className={classNames("block overflow-hidden rounded-full bg-theme-400/30 dark:bg-white/12", className)}>
      <span
        className={classNames("block h-full rounded-full", tone.bar)}
        style={{ width: barWidth(account.usedPercent) }}
      />
    </span>
  );
}

function StatusLine({ data, error, now, t, locale, timeZone }) {
  if (error) {
    return (
      <span className="flex items-center gap-1 text-amber-700 dark:text-amber-400">
        <LuTriangleAlert className="h-3 w-3 shrink-0" aria-hidden="true" />
        {data
          ? t("uogptquota.stale", { time: formatClock(data.updatedAt, locale, timeZone) })
          : t("uogptquota.unavailable")}
      </span>
    );
  }
  if (!data) return <span className={TEXT.muted}>{t("uogptquota.loading")}</span>;

  const minutes = minutesSince(data.updatedAt, now);
  let label = "";
  if (minutes === 0) label = t("uogptquota.updatedJustNow");
  else if (minutes !== null && minutes < 60) label = t("uogptquota.updatedMinutesAgo", { minutes });
  else if (minutes !== null) label = t("uogptquota.updatedAt", { time: formatClock(data.updatedAt, locale, timeZone) });
  return <span className={TEXT.muted}>{label}</span>;
}

function Strip({ data, error, open, onToggle, now, t, locale, timeZone }) {
  const stale = Boolean(error);
  const accounts = data?.accounts ?? [];
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={t("uogptquota.openDetail")}
      onClick={onToggle}
      className={classNames(
        "uogptquota-strip @container w-full flex-col gap-1 rounded-xl px-3.5 py-2 text-left",
        "border border-theme-400/30 dark:border-white/10 bg-theme-100/30 dark:bg-white/[0.045]",
        "hover:bg-theme-100/50 dark:hover:bg-white/[0.08] transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-300",
      )}
    >
      <span className="flex w-full items-center justify-between gap-3">
        <span className="flex shrink-0 items-center gap-1.5">
          <LuGauge className="h-[15px] w-[15px] text-blue-500 dark:text-blue-300" aria-hidden="true" />
          <span className={classNames("text-[12.5px] font-semibold tracking-wide", TEXT.primary)}>
            {t("uogptquota.title")}
          </span>
          <span className={classNames("hidden text-[11.5px] @sm:inline", TEXT.muted)}>{t("uogptquota.weekly")}</span>
        </span>
        <span className="flex min-w-0 items-center gap-1.5 text-[11.5px]">
          <StatusLine data={data} error={error} now={now} t={t} locale={locale} timeZone={timeZone} />
          <LuChevronDown
            className={classNames("h-3.5 w-3.5 transition-transform", TEXT.muted, open && "rotate-180")}
            aria-hidden="true"
          />
        </span>
      </span>

      {data && accounts.length === 0 && (
        <span className={classNames("text-xs", TEXT.muted)}>{t("uogptquota.noAccounts")}</span>
      )}

      {accounts.length > 0 && (
        <span className="grid w-full grid-cols-[fit-content(96px)_minmax(40px,1fr)_auto_auto] items-center gap-x-2.5 gap-y-1">
          {accounts.map((account, index) => {
            const tone = TONE_CLASSES[stale ? "muted" : toneFor(account)];
            return (
              <span
                // accounts carry no ids on purpose; their order is stable between refreshes
                // eslint-disable-next-line react/no-array-index-key
                key={index}
                className="contents"
              >
                <span className={classNames("flex min-w-0 items-center gap-1 text-xs", TEXT.secondary)}>
                  <span className="truncate">{accountName(account, index, t)}</span>
                  {account.paused && (
                    <LuCirclePause
                      className={classNames("h-3 w-3 shrink-0", TEXT.muted)}
                      role="img"
                      aria-label={t("uogptquota.paused")}
                      title={t("uogptquota.paused")}
                    />
                  )}
                </span>
                <Bar account={account} stale={stale} className="h-1.5" />
                <span className={classNames("text-right text-[13px] font-semibold tabular-nums", tone.text)}>
                  {percentLabel(account, t)}
                </span>
                <span className={classNames("truncate text-right text-[11.5px] tabular-nums", TEXT.muted)}>
                  {resetLabel(account, t, locale, timeZone)}
                </span>
              </span>
            );
          })}
        </span>
      )}

      {data && (
        <span
          className={classNames(
            "flex w-full flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] tabular-nums",
            TEXT.muted,
          )}
        >
          <span className="whitespace-nowrap">
            {t("uogptquota.thisWeek")}{" "}
            <span className={classNames("font-medium", TEXT.primary)}>
              {formatTokens(data.week?.totalTokens, locale)}
            </span>{" "}
            {t("uogptquota.tok")} ·{" "}
            <span className={classNames("font-medium", TEXT.primary)}>{formatUsd(data.week?.costUsd, locale)}</span>
          </span>
          <span aria-hidden="true" className="hidden h-[11px] w-px bg-theme-400/40 @sm:block dark:bg-white/20" />
          <span className="whitespace-nowrap">
            {t("uogptquota.total")}{" "}
            <span className={classNames("font-medium", TEXT.primary)}>{formatTokens(data.total?.tokens, locale)}</span>{" "}
            {t("uogptquota.tok")} ·{" "}
            <span className={classNames("font-medium", TEXT.primary)}>{formatUsd(data.total?.costUsd, locale)}</span>
          </span>
          <span className="ml-auto hidden whitespace-nowrap @md:inline">{t("uogptquota.apiEquivalent")}</span>
        </span>
      )}
    </button>
  );
}

function Pill({ data, error, open, onToggle, t, locale, timeZone }) {
  const lead = leadAccount(data?.accounts);
  const stale = Boolean(error);
  const tone = TONE_CLASSES[!lead || stale ? "muted" : toneFor(lead)];
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={t("uogptquota.openDetail")}
      onClick={onToggle}
      className={classNames(
        "uogptquota-pill inline-flex items-center gap-2 rounded-full px-3 py-1.5",
        "border border-theme-400/30 dark:border-white/10 bg-theme-100/30 dark:bg-white/[0.045]",
        "hover:bg-theme-100/50 dark:hover:bg-white/[0.08] transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-300",
      )}
    >
      <LuGauge className="h-3.5 w-3.5 text-blue-500 dark:text-blue-300" aria-hidden="true" />
      <span className={classNames("text-xs font-semibold", TEXT.primary)}>GPT</span>
      {lead ? (
        <>
          <Bar account={lead} stale={stale} className="h-[5px] w-16" />
          <span className={classNames("text-[12.5px] font-semibold tabular-nums", tone.text)}>
            {percentLabel(lead, t)}
          </span>
          <span className={classNames("whitespace-nowrap text-[11.5px]", TEXT.muted)}>
            {resetLabel(lead, t, locale, timeZone)}
          </span>
        </>
      ) : (
        <span className={classNames("text-[11.5px]", TEXT.muted)}>
          {error ? t("uogptquota.unavailable") : t("uogptquota.loading")}
        </span>
      )}
      {error && lead && <LuTriangleAlert className="h-3 w-3 text-amber-700 dark:text-amber-400" aria-hidden="true" />}
    </button>
  );
}

function Stat({ label, value, children }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-[10px] bg-theme-200/40 dark:bg-white/[0.045] px-3 py-2.5">
      <span className={classNames("text-[11.5px]", TEXT.muted)}>{label}</span>
      <span className={classNames("text-[22px] font-semibold leading-tight tabular-nums", TEXT.primary)}>{value}</span>
      <span className={classNames("text-[11px] leading-relaxed", TEXT.muted)}>{children}</span>
    </div>
  );
}

function Detail({ data, error, isValidating, onRefresh, now, t, locale, timeZone }) {
  const stale = Boolean(error);
  const week = data?.week ?? {};
  const total = data?.total ?? {};
  return (
    <section
      aria-label={t("uogptquota.detailTitle")}
      className={classNames(
        "uogptquota-detail absolute top-full z-40 mt-2 w-[460px] max-w-[calc(100vw-2.5rem)]",
        "flex flex-col gap-[18px] rounded-[14px] p-[18px] pb-4 text-left shadow-2xl shadow-black/40",
        "border border-theme-400/30 dark:border-white/10 bg-theme-50 dark:bg-theme-800",
      )}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className={classNames("m-0 text-[15px] font-semibold", TEXT.primary)}>{t("uogptquota.detailTitle")}</h2>
          <p className={classNames("m-0 text-[11.5px]", TEXT.muted)}>{t("uogptquota.detailSubtitle")}</p>
        </div>
        <div className="flex items-center gap-1.5 text-[11.5px]">
          <StatusLine data={data} error={error} now={now} t={t} locale={locale} timeZone={timeZone} />
          <button
            type="button"
            aria-label={t("uogptquota.refresh")}
            onClick={onRefresh}
            className={classNames(
              "inline-flex h-8 w-8 items-center justify-center rounded-lg",
              "border border-theme-400/30 dark:border-white/10 bg-theme-100/40 dark:bg-white/[0.04]",
              "hover:bg-theme-100/70 dark:hover:bg-white/[0.08]",
              TEXT.secondary,
            )}
          >
            <LuRefreshCw className={classNames("h-3.5 w-3.5", isValidating && "animate-spin")} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="flex flex-col gap-2">
        <h3 className={classNames("m-0 text-xs font-semibold tracking-wider", TEXT.muted)}>
          {t("uogptquota.quotaHeading")}
        </h3>
        {data && data.accounts.length === 0 && (
          <p className={classNames("m-0 text-xs", TEXT.muted)}>{t("uogptquota.noAccounts")}</p>
        )}
        {(data?.accounts ?? []).map((account, index) => {
          const tone = TONE_CLASSES[stale ? "muted" : toneFor(account)];
          return (
            <div
              // eslint-disable-next-line react/no-array-index-key
              key={index}
              className="flex flex-col gap-[7px] rounded-[10px] bg-theme-200/40 dark:bg-white/[0.045] px-3 pt-[11px] pb-2.5"
            >
              <div className="flex items-baseline justify-between gap-2.5">
                <span className="flex items-center gap-2">
                  <span className={classNames("text-[13px] font-medium", TEXT.primary)}>
                    {accountName(account, index, t)}
                  </span>
                  {account.plan && (
                    <span
                      className={classNames(
                        "rounded-full border border-theme-400/40 dark:border-white/15 px-[7px] py-px text-[10.5px]",
                        TEXT.secondary,
                      )}
                    >
                      {account.plan}
                    </span>
                  )}
                  {account.paused && (
                    <span
                      className={classNames(
                        "flex items-center gap-1 rounded-full bg-theme-400/20 dark:bg-white/10 px-[7px] py-px text-[10.5px]",
                        TEXT.secondary,
                      )}
                    >
                      <LuCirclePause className="h-3 w-3" aria-hidden="true" />
                      {t("uogptquota.paused")}
                    </span>
                  )}
                </span>
                <span className="flex items-baseline gap-1">
                  <span className={classNames("text-[21px] font-semibold tabular-nums", tone.text)}>
                    {percentLabel(account, t)}
                  </span>
                  {!account.limitReached && account.status !== "error" && (
                    <span className={classNames("text-[11.5px]", TEXT.muted)}>{t("uogptquota.used")}</span>
                  )}
                </span>
              </div>
              <Bar account={account} stale={stale} className="h-2" />
              <div className={classNames("flex justify-between gap-2.5 text-[11.5px] tabular-nums", TEXT.muted)}>
                <span>{resetLabel(account, t, locale, timeZone)}</span>
                <span className={TEXT.secondary}>{leftLabel(account.resetAt, now, t)}</span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-col gap-2">
        <h3 className={classNames("m-0 text-xs font-semibold tracking-wider", TEXT.muted)}>
          {t("uogptquota.usageHeading")} <span className="font-normal">· {t("uogptquota.usageHint")}</span>
        </h3>
        <div className="grid grid-cols-2 gap-2">
          <Stat label={t("uogptquota.tokens")} value={formatTokens(week.totalTokens, locale)}>
            {t("uogptquota.inputLine", { input: formatTokens(week.inputTokens, locale) })}
            <br />
            {t("uogptquota.cachedLine", { cached: formatTokens(week.cachedInputTokens, locale) })}
            <br />
            {t("uogptquota.outputLine", { output: formatTokens(week.outputTokens, locale) })}
          </Stat>
          <Stat label={t("uogptquota.cost")} value={formatUsd(week.costUsd, locale)}>
            {week.forecastUsd !== null && week.forecastUsd !== undefined ? (
              <>
                {t("uogptquota.forecast", { cost: formatUsd(week.forecastUsd, locale) })}
                <br />
                {t("uogptquota.forecastTokens", { tokens: formatTokens(week.forecastTokens, locale) })}
              </>
            ) : (
              t("uogptquota.forecastNone")
            )}
          </Stat>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className={classNames("m-0 text-xs font-semibold tracking-wider", TEXT.muted)}>{t("uogptquota.total")}</h3>
        <div className="grid grid-cols-2 gap-2">
          <Stat label={t("uogptquota.totalTokens")} value={formatTokens(total.tokens, locale)}>
            {t("uogptquota.totalTokensSource")}
          </Stat>
          <Stat label={t("uogptquota.totalCost")} value={formatUsd(total.costUsd, locale)}>
            {total.costSince
              ? t("uogptquota.totalCostSince", { date: formatDay(total.costSince, locale, timeZone) })
              : t("uogptquota.totalCostSource")}
          </Stat>
        </div>
      </div>

      <footer className="border-t border-theme-400/20 dark:border-white/[0.08] pt-3">
        <p className={classNames("m-0 text-[11px] leading-relaxed", TEXT.muted)}>{t("uogptquota.costNote")}</p>
      </footer>
    </section>
  );
}

export default function UoGptQuota({ options }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const timeZone = options.timeZone ?? "Asia/Tokyo";
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(null);
  const rootRef = useRef(null);

  const { data, error, isValidating, mutate } = useSWR(
    `/api/widgets/uogptquota?${new URLSearchParams({ index: String(options.index ?? 0) }).toString()}`,
    fetchQuota,
    { refreshInterval: options.refreshInterval ?? 60000 },
  );

  // relative times ("3分前", "あと4日") need the client clock; the first render stays neutral to hydrate cleanly
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const interval = setInterval(tick, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const toggle = () => setOpen((value) => !value);
  const shared = { data, error, open, onToggle: toggle, now, t, locale, timeZone };

  return (
    <div ref={rootRef} className="information-widget-uogptquota relative">
      <Strip {...shared} />
      <Pill {...shared} />
      {open && (
        <Detail
          data={data}
          error={error}
          isValidating={isValidating}
          onRefresh={() => mutate()}
          now={now}
          t={t}
          locale={locale}
          timeZone={timeZone}
        />
      )}
    </div>
  );
}
