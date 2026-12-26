import classNames from "classnames";
import { useTranslation } from "next-i18next/pages";
import Head from "next/head";
import { useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import useSWR from "swr";
import { SettingsContext } from "utils/contexts/settings";

import styles from "./sign-battery-alert.module.css";

// 门口打刻ボード的电量警示。
//   警示条：一直在最顶部，关不掉；电插上、牌子报回正常后自己消失。
//   确认框：快没电 / 已没电 / 可能已没电时在画面中间弹一次，点了确认只收起确认框，警示条还在。
//   标签页标题：主页开在后台标签页里也能看到。
const REFRESH_MS = 30 * 1000;
const HEIGHT_VAR = "--uosign-alert-height";
const TIME_ZONE = "Asia/Tokyo";
const KINDS = ["low", "critical", "empty", "lost"];
const URGENT_KINDS = ["critical", "empty", "lost"];

// 确认过之后，同一轮同一种警示多久再弹一次（一直没人充电的情况）。
const REMIND_AGAIN_MS = 4 * 60 * 60 * 1000;
const ACK_STORAGE_KEY = "uosign-ack";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function jstParts(date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  return Object.fromEntries(parts.map((part) => [part.type, part.value]));
}

// 当天只写时刻，隔天带上日期。
export function formatLastReport(iso, now = new Date()) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const then = jstParts(date);
  const today = jstParts(now);
  const time = `${then.hour}:${then.minute}`;
  return then.month === today.month && then.day === today.day ? time : `${then.month}/${then.day} ${time}`;
}

// 这台电脑上确认过哪些警示：{ "设备|种类|这一轮的起点": 确认时刻 }。过期的顺手清掉。
export function readAcks(now = Date.now()) {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(ACK_STORAGE_KEY) || "{}");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed).filter(([, at]) => typeof at === "number" && now - at < REMIND_AGAIN_MS && at <= now),
    );
  } catch (e) {
    return {};
  }
}

function writeAcks(acks) {
  try {
    window.localStorage.setItem(ACK_STORAGE_KEY, JSON.stringify(acks));
  } catch (e) {
    // 存不了（隐私模式等）就只在这次打开期间记住
  }
}

function BatteryIcon({ kind, percent, className }) {
  const gone = kind === "empty" || kind === "lost";
  const share = typeof percent === "number" ? Math.min(Math.max(percent, 8), 100) / 100 : 0.2;
  return (
    <svg className={className} viewBox="0 0 28 16" aria-hidden="true" focusable="false">
      <rect x="1" y="1" width="22" height="14" rx="3.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <rect x="24.5" y="5" width="2.5" height="6" rx="1.2" fill="currentColor" />
      {gone ? (
        <path d="M8 4.5l8 7M16 4.5l-8 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      ) : (
        <rect x="3.6" y="3.6" width={Math.max(16.8 * share, 2.4)} height="8.8" rx="1.6" fill="currentColor" />
      )}
    </svg>
  );
}

export default function SignBatteryAlert() {
  const { t } = useTranslation();
  const { settings } = useContext(SettingsContext) ?? {};
  // 主页常被放在后台标签页里：那时也要照常去问，标签页标题才来得及变。
  const { data } = useSWR("/api/uosign/status", { refreshInterval: REFRESH_MS, refreshWhenHidden: true });
  const [mounted, setMounted] = useState(false);
  const [height, setHeight] = useState(0);
  const [acks, setAcks] = useState({});
  const [now, setNow] = useState(() => Date.now());
  const barRef = useRef(null);

  // 只认服务器明确给出的提醒；还没取到、取失败、格式不对，一律不显示。
  const alert = Array.isArray(data?.alerts) ? data.alerts.find((item) => KINDS.includes(item?.kind)) : null;
  const visible = Boolean(alert);
  const urgent = visible && URGENT_KINDS.includes(alert.kind);
  const ackKey = urgent ? `${alert.device}|${alert.kind}|${alert.since ?? ""}` : null;

  useEffect(() => {
    setMounted(true);
    setAcks(readAcks());

    // 同一台电脑的另一个标签页里点了确认，这边也跟着收起。
    const onStorage = (event) => {
      if (event.key === ACK_STORAGE_KEY) setAcks(readAcks());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // 警示在的时候每分钟看一次表：确认过了但一直没人充电，到时间再弹。
  useEffect(() => {
    if (!urgent) return undefined;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 60 * 1000);
    return () => clearInterval(timer);
  }, [urgent, ackKey]);

  // 把自己的高度告诉页面：下面的公告条和正文跟着往下让。
  useIsomorphicLayoutEffect(() => {
    const root = document.documentElement;
    const bar = barRef.current;
    if (!visible || !bar) {
      root.style.removeProperty(HEIGHT_VAR);
      setHeight(0);
      return undefined;
    }

    const apply = () => {
      const next = Math.round(bar.getBoundingClientRect().height);
      root.style.setProperty(HEIGHT_VAR, `${next}px`);
      setHeight(next);
    };
    apply();

    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(apply);
    observer?.observe(bar);
    return () => {
      observer?.disconnect();
      root.style.removeProperty(HEIGHT_VAR);
    };
  }, [visible, mounted, alert?.kind]);

  if (!visible || !mounted || typeof document === "undefined") {
    return null;
  }

  const { kind, percent } = alert;
  const name = t("uosign.name");
  const lastReport = kind === "lost" ? formatLastReport(alert.lastReportAt) : "";
  const showPercent = typeof percent === "number" && kind !== "empty";
  const ackedAt = ackKey ? acks[ackKey] : undefined;
  const askToConfirm = urgent && !(typeof ackedAt === "number" && now - ackedAt < REMIND_AGAIN_MS);

  const acknowledge = () => {
    const next = { ...readAcks(), [ackKey]: Date.now() };
    writeAcks(next);
    setAcks(next);
  };

  const meta = (showPercent || lastReport) && (
    <>
      {lastReport && <span>{t("uosign.lastReport", { time: lastReport })}</span>}
      {showPercent && <span>{t("uosign.remaining", { percent })}</span>}
    </>
  );

  const bar = (
    <div
      ref={barRef}
      className={classNames(styles["sign-battery-alert"], styles[`sign-battery-alert--${kind}`])}
      role="alert"
      data-kind={kind}
    >
      <div className={styles["sign-battery-alert__tag"]}>
        <BatteryIcon kind={kind} percent={percent} className={styles["sign-battery-alert__icon"]} />
        {name}
      </div>
      <p className={styles["sign-battery-alert__text"]}>{t(`uosign.${kind}`)}</p>
      {meta && <div className={styles["sign-battery-alert__meta"]}>{meta}</div>}
    </div>
  );

  const dialog = askToConfirm && (
    <div className={styles["sign-battery-dialog"]} data-sign-dialog={kind}>
      <div
        className={styles["sign-battery-dialog__card"]}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="sign-battery-dialog-title"
      >
        <BatteryIcon kind={kind} percent={percent} className={styles["sign-battery-dialog__icon"]} />
        <h2 id="sign-battery-dialog-title" className={styles["sign-battery-dialog__title"]}>
          {t(`uosign.dialog.${kind}`, { name })}
        </h2>
        <p className={styles["sign-battery-dialog__text"]}>{t("uosign.dialog.action")}</p>
        {meta && <p className={styles["sign-battery-dialog__meta"]}>{meta}</p>}
        <button type="button" className={styles["sign-battery-dialog__confirm"]} onClick={acknowledge}>
          {t("uosign.dialog.confirm")}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <Head>
        <title>{`⚠ ${t("uosign.tabTitle", { name })} | ${settings?.title || "Homepage"}`}</title>
      </Head>
      {createPortal(bar, document.body)}
      {dialog ? createPortal(dialog, document.body) : null}
      <div style={{ height }} aria-hidden="true" />
    </>
  );
}
