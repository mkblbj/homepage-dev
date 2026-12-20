/*
 * uoattention — 運営対応（company operations to-do）
 *
 * Endpoint: "attention" → GET /api/attention (read-only snapshot).
 * The refresh button only re-reads the snapshot; POST /api/admin/attention/refresh
 * is never proxied and is not reachable through this widget's mappings.
 *
 * Contract rules encoded here — do NOT "simplify" them:
 *   - null counts are UNKNOWN → rendered as "—", NEVER as 0.
 *   - top-level `status` is decided by the Server; this widget only maps it to a tone.
 *   - `partial` and every sources.* { stale, updatedAtJST, lastError, coveredShopCount } stay visible.
 *   - reviews cover JST today + the previous 6 calendar days (not a rolling 168h).
 *   - reviewUrl is intentionally NOT linked: operators are logged into RMS anyway and
 *     each shop replies there, so the feed is read-only context.
 *   - no buyer-identifying fields exist in the payload and none are displayed.
 *   - Mercari Shops' inquiries ride along (mercariInquiries): its shops get a card of their
 *     own beside 楽天's, the headline counts every platform's unanswered inquiries, and
 *     overdue stays 楽天's alone.
 *   - "inquiries" → GET /api/inquiries/open lists what is waiting for a reply. On the main
 *     view they take the hero's right side (how many, how long, in which lane), and the
 *     orders and the reviews, which have less to say, a line each under the total. The list
 *     itself, in four lanes by the category the customer picked on 楽天 (delivery / returns /
 *     product / other) so that people other than customer support find their own, is a
 *     second widget entry with `view: inquiries`, meant for a tab of its own; `inquiriesTab`
 *     on the main entry names that tab so the hero can open it. It is optional: an older
 *     backend answers 404, and then the hero shows its three tiles instead. Widget-level
 *     loading and error stay tied to /api/attention alone.
 */
import Container from "components/services/widget/container";
import { useTranslation } from "next-i18next/pages";
import { Fragment, useCallback, useContext, useMemo, useState } from "react";

import { DASH, buildAttentionModel, isNil, sumNullable } from "./attention-model.mjs";
import { BUCKETS, buildInquiriesModel, waitingWithUnread } from "./inquiries-model.mjs";
import ShopLogo from "./shop-logo";

import { buildReportModel, normalizeLang } from "components/inquiry-report/report-model.mjs";
import ReportSummaryCard from "components/inquiry-report/summary-card";
import { slugifyAndEncode } from "components/tab";
import { TabContext } from "utils/contexts/tab";
import useWidgetAPI from "utils/proxy/use-widget-api";

const NS = "uoattention";
// /api/attention refreshes server-side every 10 min (to-dos) / 30 min (reviews);
// polling faster does not make the data fresher.
const DEFAULT_REFRESH_INTERVAL = 60000;
// Shop logos are URLs that essentially never change — no need to follow the snapshot cadence.
const LOGO_REFRESH_INTERVAL = 1800000;
// お問い合わせ日報 is written once a morning; a slow re-read is plenty.
const REPORT_REFRESH_INTERVAL = 600000;
// The feed can carry up to 20 items; showing them all makes the card dominate the board.
const FEED_PREVIEW_COUNT = 6;

const ACCENT = "#C6362B"; // 楽天アクセント / critical — for fills, which sit on their own tint
const WARN = "#D97706"; // attention
const INFO = "#2E7DF6"; // reviews / data-viz blue
// Text needs a theme-aware pair instead: the flat accent is too dark to read against a
// bright background image showing through the translucent card. Matches uoperformance.
const ACCENT_TEXT = "text-rose-700 dark:text-rose-400";

const TONE = {
  critical: {
    pill: "border-rose-400/40 bg-rose-500/10 text-rose-600 dark:text-rose-300",
    dot: "bg-rose-500",
    color: ACCENT,
  },
  attention: {
    pill: "border-amber-400/40 bg-amber-500/10 text-amber-600 dark:text-amber-300",
    dot: "bg-amber-500",
    color: WARN,
  },
  normal: {
    pill: "border-emerald-400/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
    dot: "bg-emerald-500",
    color: "#0E9F6E",
  },
  unknown: {
    pill: "border-theme-400/40 bg-theme-500/10 text-theme-600 dark:text-theme-300",
    dot: "bg-theme-400",
    color: "#64748B",
  },
};

const RATING_TONE = {
  1: "border-rose-400/40 bg-rose-500/10 text-rose-600 dark:text-rose-300",
  2: "border-amber-400/40 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  3: "border-theme-400/30 bg-theme-500/10 text-theme-700 dark:text-theme-200",
};

const toneOf = (status) => TONE[status] || TONE.unknown;
const statusLabel = (t, status) => t(`${NS}.status.${TONE[status] ? status : "unknown"}`);

function fmt(t, value) {
  return t("common.number", { value: Number(value) || 0 });
}

/** null/undefined → "—"; numbers → grouped digits. */
function fmtNullable(t, value) {
  return isNil(value) ? DASH : fmt(t, value);
}

function ClipboardIcon() {
  return (
    <span
      className="inline-flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[9px] border"
      style={{ color: ACCENT, backgroundColor: "rgba(198,54,43,.08)", borderColor: "rgba(198,54,43,.22)" }}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M9 4h6v3H9z" />
        <path d="M15 5.5h2.5A1.5 1.5 0 0 1 19 7v12a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19V7a1.5 1.5 0 0 1 1.5-1.5H9" />
        <path d="m8.5 13 2.2 2.2 4.3-4.3" />
      </svg>
    </span>
  );
}

function RefreshButton({ onRefresh, t }) {
  return (
    <button
      type="button"
      onClick={onRefresh}
      title={t(`${NS}.refresh`)}
      aria-label={t(`${NS}.refresh`)}
      className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-[10px] border border-theme-300/50 text-theme-600 transition-colors hover:bg-theme-200/40 hover:text-theme-900 dark:border-theme-600/50 dark:text-theme-300 dark:hover:bg-theme-700/40 dark:hover:text-theme-50"
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M20 12a8 8 0 1 1-2.35-5.65" />
        <path d="M20 3v4h-4" />
      </svg>
    </button>
  );
}

/** One source freshness chip: stale / lastError / coveredShopCount are all part of the contract. */
function SourceChip({ name, source, t }) {
  const ok = source?.ok !== false;
  const stale = source?.stale === true;
  let tone = TONE.normal;
  let state = t(`${NS}.sourceOk`);
  if (!ok) {
    tone = TONE.unknown;
    state = t(`${NS}.sourceUnavailable`);
  } else if (stale) {
    tone = TONE.attention;
    state = t(`${NS}.sourceStale`);
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2 rounded-[9px] border border-theme-300/40 bg-theme-200/30 py-1 pl-2.5 pr-3 dark:border-theme-600/40 dark:bg-white/[0.06]">
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${tone.dot}`} />
      <span className="text-[11px] font-bold text-theme-800 dark:text-theme-100">{name}</span>
      <span className="text-[10.5px] font-semibold" style={{ color: tone.color }}>
        {state}
      </span>
      <span className="text-[10.5px] font-medium tabular-nums text-theme-600 dark:text-theme-300">
        {t(`${NS}.fetchedAt`)} {source?.updatedAtJST || DASH}
        {source?.lastAttemptAtJST ? ` · ${t(`${NS}.attemptedAt`)} ${source.lastAttemptAtJST}` : ""}
        {isNil(source?.coveredShopCount) ? "" : ` · ${source.coveredShopCount}`}
      </span>
      {source?.lastError ? (
        <span className="font-mono text-[10.5px] font-medium text-rose-600 dark:text-rose-300">{source.lastError}</span>
      ) : null}
    </span>
  );
}

function KpiCard({ label, hint, value, sub, subAlert }) {
  return (
    <div
      data-testid="kpi-card"
      className="flex min-w-0 flex-col gap-2 rounded-xl border border-theme-300/30 bg-theme-100/60 p-3.5 dark:border-white/[0.06] dark:bg-white/[0.03]"
    >
      <span className="flex items-center gap-1.5 text-[11px] font-bold text-theme-800 dark:text-theme-100">
        {label}
        {hint ? <span className="font-medium text-theme-600 dark:text-theme-300">{hint}</span> : null}
      </span>
      <span className="text-[30px] font-extrabold leading-[0.9] tabular-nums text-theme-900 dark:text-theme-50">
        {value}
      </span>
      <span
        className={`text-[10.5px] font-medium tabular-nums ${subAlert ? ACCENT_TEXT : "text-theme-600 dark:text-theme-300"}`}
      >
        {sub}
      </span>
    </div>
  );
}

// A shop off 楽天 says which platform it is on: 3911 is a 楽天 shop and a Mercari shop.
function PlatformTag({ platform, t }) {
  if (platform !== "mercari") return null;
  return (
    <span className="inline-flex shrink-0 rounded-md border border-theme-300/50 px-1 text-[9.5px] font-bold text-theme-600 dark:border-white/15 dark:text-theme-300">
      {t(`${NS}.platformMercari`)}
    </span>
  );
}

// A shop with something to handle. Only the counts it actually has are listed; an unknown
// count stays on the card as "—", since it is not a zero. A Mercari shop counts only its
// inquiries: the unanswered ones and those its seller is already handling.
function ShopCard({ shop, t }) {
  const tone = toneOf(shop.status);
  const mercari = shop.platform === "mercari";
  const counts = (
    mercari
      ? [
          { key: "inquiry", label: t(`${NS}.inquiriesShort`), value: shop.inquiry },
          { key: "handling", label: t(`${NS}.inquiriesHandling`), value: shop.handling },
        ]
      : [
          { key: "pending", label: t(`${NS}.pendingOrders`), value: shop.pending },
          { key: "inquiry", label: t(`${NS}.inquiriesShort`), value: shop.inquiry },
          { key: "reviews", label: t(`${NS}.reviews`), value: shop.reviews },
        ]
  ).filter((count) => count.value !== 0);

  return (
    <div
      data-testid="shop-card"
      className="flex min-w-0 flex-col gap-2 rounded-xl border border-theme-300/30 bg-theme-100/60 py-2.5 pl-3 pr-3.5 dark:border-white/[0.06] dark:bg-white/[0.03]"
      style={{ borderLeft: `3px solid ${tone.color}` }}
    >
      <div className="flex min-w-0 items-center gap-2">
        <ShopLogo name={shop.name} url={shop.logoUrl} size={18} />
        <span data-testid="shop-name" className="truncate text-[13px] font-bold text-theme-900 dark:text-theme-50">
          {shop.name}
        </span>
        <PlatformTag platform={shop.platform} t={t} />
        <span className={`inline-flex shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${tone.pill}`}>
          {statusLabel(t, shop.status)}
        </span>
        <span className="ml-auto flex shrink-0 items-baseline gap-0.5">
          <span
            data-testid="shop-total"
            className="text-[20px] font-extrabold leading-none tabular-nums text-theme-900 dark:text-theme-50"
          >
            {fmtNullable(t, shop.total)}
          </span>
          <span className="text-[10px] font-bold text-theme-600 dark:text-theme-300">{t(`${NS}.unit`)}</span>
        </span>
      </div>
      {counts.length > 0 ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
          {counts.map((count) => (
            <span key={count.key} className="inline-flex items-center gap-1">
              <span className="font-medium text-theme-600 dark:text-theme-300">{count.label}</span>
              <span className="font-bold tabular-nums text-theme-900 dark:text-theme-50">
                {fmtNullable(t, count.value)}
              </span>
              {count.key === "inquiry" && !mercari && (isNil(shop.overdue) || shop.overdue > 0) ? (
                <span
                  className={`font-bold ${isNil(shop.overdue) ? "text-theme-500 dark:text-theme-400" : ACCENT_TEXT}`}
                >
                  {t(`${NS}.overdue`)} {fmtNullable(t, shop.overdue)}
                </span>
              ) : null}
              {count.key === "reviews"
                ? shop.stars.map((x) => (
                    <span
                      key={x.star}
                      className={`inline-flex items-center gap-0.5 rounded-md border px-1.5 py-px text-[10px] font-bold tabular-nums ${RATING_TONE[x.star]}`}
                    >
                      {x.star}★{x.n}
                    </span>
                  ))
                : null}
            </span>
          ))}
        </div>
      ) : null}
      {shop.lastError ? (
        <span
          title={shop.lastError}
          className="truncate font-mono text-[10.5px] font-medium text-rose-600 dark:text-rose-300"
        >
          {shop.lastError}
        </span>
      ) : null}
    </div>
  );
}

// Shops with nothing to handle share one line instead of a card each.
function QuietShops({ shops, t }) {
  return (
    <div data-testid="quiet-shops" className="flex flex-wrap items-center gap-x-2 gap-y-1.5 px-1">
      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-300">
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
        {t(`${NS}.quietShops`, { count: shops.length })}
      </span>
      <span className="text-[10.5px] font-medium text-theme-500 dark:text-theme-400">{t(`${NS}.quietNote`)}</span>
      {shops.map((shop) => (
        <span
          key={shop.key}
          className="inline-flex items-center gap-1 rounded-md border border-theme-300/40 bg-theme-100/40 px-1.5 py-0.5 text-[11px] font-semibold text-theme-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-theme-200"
        >
          <ShopLogo name={shop.name} url={shop.logoUrl} size={13} />
          {shop.name}
          <PlatformTag platform={shop.platform} t={t} />
        </span>
      ))}
    </div>
  );
}

// The inquiry list: a coloured head per topic, and each inquiry a card darker than the ground
// with its wait in a status colour. Its type follows the review feed: 12px headings, 11px for
// what is read, 10px for what is glanced at.
const INK = "text-theme-900 dark:text-theme-50";
const INK_2 = "text-theme-700 dark:text-theme-200";
// theme-400 would be the quieter grey, but the board's own ground is light enough (a blurred
// picture behind a card) to leave it at 3.3:1; theme-300 keeps the small print above 4.5:1.
const INK_3 = "text-theme-600 dark:text-theme-300";
const HAIRLINE = "border-theme-300/60 dark:border-white/[0.09]";

// How long a row has waited, in the status colours the rest of the widget uses: the mark in
// the headline and the lane's bar, the chip on the row, and the row's left edge (like a shop
// card's). A day or more is a solid chip, half a day a tinted one: they differ in weight, not
// in hue alone, and the number itself says how long.
const WAIT_MARK = {
  critical: "bg-rose-500 dark:bg-rose-400",
  warn: "bg-amber-500 dark:bg-amber-400",
  normal: "bg-theme-500 dark:bg-theme-400",
  unknown: "bg-theme-500 dark:bg-theme-400",
};
const WAIT_CHIP = {
  critical: "border-rose-600 bg-rose-600 text-white",
  warn: RATING_TONE[2],
  normal: RATING_TONE[3],
  unknown: RATING_TONE[3],
};
const WAIT_EDGE = { critical: ACCENT, warn: WARN, normal: TONE.unknown.color, unknown: TONE.unknown.color };

// Each topic has a colour of its own, none of them a status colour, so a lane is found by
// its colour before its name is read: on the lane's head, and on the topic's count in the
// main view's line.
const TOPIC_TONE = {
  delivery: {
    band: "border-sky-400/40 bg-sky-500/15 dark:border-sky-300/30 dark:bg-sky-400/20",
    icon: "text-sky-600 dark:text-sky-300",
    pill: "border-sky-400/40 bg-sky-500/10 text-sky-700 dark:border-sky-300/30 dark:bg-sky-400/20 dark:text-sky-100",
  },
  returns: {
    band: "border-violet-400/40 bg-violet-500/15 dark:border-violet-300/30 dark:bg-violet-400/20",
    icon: "text-violet-600 dark:text-violet-300",
    pill: "border-violet-400/40 bg-violet-500/10 text-violet-700 dark:border-violet-300/30 dark:bg-violet-400/20 dark:text-violet-100",
  },
  product: {
    band: "border-teal-400/40 bg-teal-500/15 dark:border-teal-300/30 dark:bg-teal-400/20",
    icon: "text-teal-600 dark:text-teal-300",
    pill: "border-teal-400/40 bg-teal-500/10 text-teal-700 dark:border-teal-300/30 dark:bg-teal-400/20 dark:text-teal-100",
  },
  other: {
    band: "border-theme-400/40 bg-theme-500/10 dark:border-white/15 dark:bg-white/10",
    icon: "text-theme-600 dark:text-theme-200",
    pill: "border-theme-400/40 bg-theme-500/10 text-theme-700 dark:border-white/15 dark:bg-white/10 dark:text-theme-100",
  },
};
// One stroke icon per topic: 24×24 path data.
const TOPIC_ICON = {
  delivery:
    "M2 6h12v10H2z M14 9h4l4 4v3h-8z M6.5 19.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4z M17.5 19.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  returns: "M9 14 4 9l5-5 M4 9h10a6 6 0 0 1 0 12h-3",
  product: "M21 8 12 3 3 8v8l9 5 9-5z M3 8l9 5 9-5 M12 13v8",
  other: "M21 12a8 8 0 0 1-11.8 7L4 20l1.1-4.6A8 8 0 1 1 21 12z",
};
// The small grey chip the review feed uses for a review's type.
const QUIET_CHIP = "bg-theme-300/40 text-theme-600 dark:bg-white/10 dark:text-theme-300";

const INQUIRY_GRID = "grid grid-cols-1 gap-x-4 @xl:grid-cols-2 @7xl:grid-cols-4";

function waitText(t, wait) {
  return wait ? t(`${NS}.openInquiries.wait.${wait.unit}`, { count: wait.value }) : DASH;
}

// The server's error code is for whoever fixes it; staff read a plain reason, and the code
// stays in the tooltip.
function sourceReason(t, source) {
  if (/AUTH/i.test(source.error || "")) return t(`${NS}.openInquiries.sourceError.auth`);

  return t(`${NS}.openInquiries.sourceStatus.${source.status}`);
}

function StrokeIcon({ d, size = 18, strokeWidth = 2 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

// The mark between two facts on one line; decoration, so a screen reader skips it.
function Dot() {
  return (
    <span aria-hidden="true" className="shrink-0">
      ・
    </span>
  );
}

// How long a customer has waited, as a chip in the wait's colour. The moment the message
// arrived is in the tooltip.
function WaitLabel({ item, t }) {
  return (
    <span
      data-testid="inquiry-wait"
      data-bucket={item.bucket}
      title={item.waitingSinceJST || undefined}
      className={`inline-flex shrink-0 rounded-md border px-1.5 py-px text-[10.5px] font-extrabold tabular-nums ${
        WAIT_CHIP[item.bucket] || WAIT_CHIP.unknown
      }`}
    >
      {waitText(t, item.wait)}
    </span>
  );
}

// A product an inquiry is about, by management number, opening its public shop page in a new
// tab. Without a page it is plain text. The full name is the tooltip.
function ProductLink({ product }) {
  if (!product.url) {
    return (
      <span title={product.name || undefined} className="min-w-0 truncate">
        {product.label}
      </span>
    );
  }

  return (
    <a
      href={product.url}
      target="_blank"
      rel="noopener noreferrer"
      title={product.name || undefined}
      className="inline-flex min-w-0 items-center gap-1 text-[11px] font-semibold text-sky-700 underline decoration-sky-500/50 underline-offset-2 hover:text-sky-900 dark:text-sky-300 dark:hover:text-sky-100"
    >
      <span className="truncate">{product.label}</span>
      <span className="inline-flex shrink-0">
        <StrokeIcon size={10} strokeWidth={2.2} d="M9 6h9v9 M18 6 7 17" />
      </span>
    </a>
  );
}

// One inquiry: how long it has waited and whose it is, what the customer last wrote, then
// which product it is about. The row is not a button, so its text stays selectable; only the
// excerpt toggles, and an open row adds the rest: every product and the order number that
// staff paste into the shop's back office.
function InquiryRow({ item, open, onToggle, closed = false, t }) {
  const ref = item.reference;
  const [product, ...otherProducts] = item.products;
  const moreCount = item.productCount - 1;
  const reference = (
    <>
      <span className="shrink-0">{t(`${NS}.openInquiries.ref.${ref.kind}`)}</span>
      <span title={ref.value} className={`min-w-0 select-all ${ref.mono ? "break-all" : "truncate"}`}>
        {ref.value}
      </span>
    </>
  );

  return (
    <div
      data-testid={closed ? "closed-inquiry" : "inquiry-row"}
      // A card of its own, darker than the ground so the text stands out, with the wait's
      // colour down its left edge like a shop card. A closed row has no wait: a neutral edge.
      className="flex min-w-0 flex-col gap-1.5 rounded-xl border border-theme-300/50 bg-theme-50/80 py-2.5 pl-3 pr-3 dark:border-white/[0.08] dark:bg-black/25"
      style={{ borderLeft: `3px solid ${closed ? WAIT_EDGE.unknown : WAIT_EDGE[item.bucket] || WAIT_EDGE.unknown}` }}
    >
      <div className="flex min-w-0 items-center gap-1.5">
        {closed ? (
          <span
            className={`inline-flex shrink-0 gap-1 rounded-md border px-1.5 py-px text-[10.5px] font-bold tabular-nums ${RATING_TONE[3]}`}
          >
            <span>{t(`${NS}.openInquiries.closedAt`)}</span>
            <span>{item.closedAtJST || DASH}</span>
          </span>
        ) : (
          <WaitLabel item={item} t={t} />
        )}
        {/* in the closed list every row is "closed", so it says its topic instead, in the topic's colour */}
        {closed ? (
          <span
            className={`shrink-0 rounded border px-1.5 py-px text-[9.5px] font-bold ${TOPIC_TONE[item.topic].pill}`}
          >
            {t(`${NS}.openInquiries.topic.${item.topic}`)}
          </span>
        ) : (
          <span className={`shrink-0 rounded px-1.5 py-px text-[9.5px] font-bold ${QUIET_CHIP}`}>
            {t(`${NS}.openInquiries.kind.${item.kind}`)}
          </span>
        )}
        <span className="ml-auto flex min-w-0 items-center gap-1.5">
          <ShopLogo name={item.shop} url={item.logoUrl} size={13} />
          <span className="truncate text-[11px] font-bold text-theme-800 dark:text-theme-100">{item.shop}</span>
          <PlatformTag platform={item.platform} t={t} />
        </span>
      </div>
      {item.excerpt ? (
        <button
          type="button"
          onClick={() => onToggle(item.key)}
          aria-expanded={open}
          title={open ? t(`${NS}.collapseReview`) : t(`${NS}.expandReview`)}
          // The customer wrote in Japanese whatever language the dashboard is in. Saying so lets
          // auto-phrase break the lines between phrases instead of in the middle of a word.
          lang="ja"
          className={`w-full text-left text-[11px] font-medium leading-relaxed [word-break:auto-phrase] ${INK} ${
            open ? "" : "line-clamp-2"
          }`}
        >
          {item.excerpt}
        </button>
      ) : null}
      <div
        data-testid="inquiry-ref"
        className={`flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-[10px] font-medium tabular-nums ${INK_3}`}
      >
        {/* the product it is about where that is known, else the number to look it up by */}
        {product ? (
          <>
            <span className="shrink-0">{t(`${NS}.openInquiries.ref.item`)}</span>
            <ProductLink product={product} />
            {moreCount > 0 ? (
              <span className="shrink-0">{t(`${NS}.openInquiries.moreProducts`, { count: moreCount })}</span>
            ) : null}
          </>
        ) : (
          reference
        )}
        {item.hasAttachment ? (
          <>
            <Dot />
            <span className="shrink-0">{t(`${NS}.openInquiries.attachment`)}</span>
          </>
        ) : null}
        {item.tag ? (
          <>
            <Dot />
            <span className="shrink-0">{item.tag}</span>
          </>
        ) : null}
      </div>
      {/* an open row adds what the line above left out */}
      {open && product ? (
        <div
          data-testid="inquiry-more"
          className={`flex min-w-0 flex-col gap-1 text-[10px] font-medium tabular-nums ${INK_3}`}
        >
          {otherProducts.map((other) => (
            <div key={other.url || other.label} className="flex min-w-0 items-baseline gap-x-1.5">
              <span className="shrink-0">{t(`${NS}.openInquiries.ref.item`)}</span>
              <ProductLink product={other} />
            </div>
          ))}
          <div className="flex min-w-0 items-baseline gap-x-1.5">{reference}</div>
        </div>
      ) : null}
    </div>
  );
}

// The waits as one bar: under 12 h, 12 to 24 h, a day or more. Thin under a lane's head,
// `thick` in the hero.
function WaitSplit({ buckets, thick = false, t }) {
  const split = BUCKETS.filter((bucket) => buckets[bucket] > 0);
  if (split.length === 0) return null;

  return (
    <div
      data-testid="lane-split"
      role="img"
      aria-label={BUCKETS.map((bucket) => `${t(`${NS}.openInquiries.bucket.${bucket}`)} ${buckets[bucket]}`).join("、")}
      className={`flex gap-0.5 ${thick ? "h-2" : "h-[3px]"}`}
    >
      {split.map((bucket) => (
        <span
          key={bucket}
          data-bucket={bucket}
          // as wide as its share of the lane
          style={{ flexGrow: buckets[bucket], flexBasis: 0 }}
          className={`rounded-full ${WAIT_MARK[bucket]}`}
        />
      ))}
    </div>
  );
}

// One topic: a head in the topic's colour saying who should look and how many wait, how the
// waits split by length, then every row.
function InquiryLane({ lane, allRead, openIds, onToggle, t }) {
  const tone = TOPIC_TONE[lane.topic];

  return (
    <section data-testid="inquiry-lane" data-topic={lane.topic} className="flex min-w-0 flex-col gap-2">
      <div className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 ${tone.band}`}>
        <span className={`inline-flex shrink-0 ${tone.icon}`}>
          <StrokeIcon size={18} d={TOPIC_ICON[lane.topic]} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className={`truncate text-[12.5px] font-extrabold leading-[1.3] ${INK}`}>
            {t(`${NS}.openInquiries.topic.${lane.topic}`)}
          </h3>
          <div className={`truncate text-[10px] font-medium ${INK_2}`}>
            {t(`${NS}.openInquiries.topicHint.${lane.topic}`)}
          </div>
        </div>
        <div className="flex shrink-0 items-baseline gap-0.5">
          <span data-testid="lane-count" className={`text-[20px] font-extrabold leading-none ${INK}`}>
            {fmt(t, lane.count)}
          </span>
          <span className={`text-[10px] font-bold ${INK_2}`}>{t(`${NS}.unit`)}</span>
        </div>
      </div>
      <WaitSplit buckets={lane.buckets} t={t} />
      {lane.items.map((item) => (
        <InquiryRow key={item.key} item={item} open={openIds.has(item.key)} onToggle={onToggle} t={t} />
      ))}
      {/* "nothing waiting" only when every shop was read: a shop that failed may still hold some */}
      {lane.count === 0 && allRead ? (
        <div className="px-1 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300">
          {t(`${NS}.openInquiries.laneEmpty`)}
        </div>
      ) : null}
    </section>
  );
}

function toggleIn(setter) {
  return (key) =>
    setter((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) {
        next.add(key);
      }

      return next;
    });
}

// The total and its three wait groups, which add up to it. With nothing waiting, or with a
// count behind it unknown, there is nothing to split.
function WaitBuckets({ model, t }) {
  if (!model.buckets || !(model.waitingCount > 0)) return null;

  return (
    <span
      data-testid="inquiry-buckets"
      className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] font-semibold ${INK_2}`}
    >
      {BUCKETS.map((bucket) => (
        <span key={bucket} data-bucket={bucket} className="inline-flex items-center gap-[5px]">
          <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${WAIT_MARK[bucket]}`} />
          {t(`${NS}.openInquiries.bucket.${bucket}`)}
          <span className={`font-extrabold tabular-nums ${INK}`}>{fmt(t, model.buckets[bucket])}</span>
        </span>
      ))}
    </span>
  );
}

// The shops whose inquiries could not be read, by name: their rows are missing from every count.
function SourceProblems({ model, t }) {
  if (model.sourceProblems.length === 0) return null;

  return (
    <span
      data-testid="inquiry-source-problems"
      className={`inline-flex min-w-0 flex-wrap items-center gap-x-1.5 text-[10.5px] font-semibold ${INK_2}`}
    >
      <span className="inline-flex text-amber-600 dark:text-amber-400">
        <StrokeIcon size={13} strokeWidth={2.2} d="M12 4 2.5 20h19z M12 10v5 M12 17.5v.5" />
      </span>
      <span>{t(`${NS}.openInquiries.sourceProblems`)}</span>
      {model.sourceProblems.map((source) => (
        <span key={source.key} title={source.error || undefined} className="inline-flex items-center">
          <span className={`font-bold ${INK}`}>{source.shop}</span>
          {source.platform === "mercari" ? (
            <span className="ml-1 inline-flex">
              <PlatformTag platform={source.platform} t={t} />
            </span>
          ) : null}
          <span>（{sourceReason(t, source)}）</span>
        </span>
      ))}
    </span>
  );
}

function updatedText(model, t) {
  return `${model.updatedTime ? t(`${NS}.openInquiries.updatedAt`, { time: model.updatedTime }) : DASH}${
    model.intervalMinutes ? ` ・ ${t(`${NS}.openInquiries.updatedEvery`, { minutes: model.intervalMinutes })}` : ""
  }`;
}

// The hero's left side: everything waiting, as one number and one bar of its three parts.
// Beside the tiles the parts are named on one line. When the inquiries take the hero's right
// side (`detailed`) the orders and the reviews have no tile, so each part gets a line of its
// own: its count, and the note its tile carried. The inquiries are then counted from their
// list (`inquiryCount`), which is read more often than the snapshot, so that the total and
// the panel beside it never say two different numbers.
function HeroTotal({ model, inquiryCount = null, detailed, t }) {
  const inquiry = isNil(inquiryCount) ? model.inquiry : inquiryCount;
  const total = isNil(inquiryCount) ? model.total : sumNullable([model.pending, inquiry, model.reviews]);
  const totalForBar = Math.max(1, (model.pending || 0) + (inquiry || 0) + (model.reviews || 0));
  const pct = (v) => `${((v || 0) / totalForBar) * 100}%`;
  const parts = [
    {
      key: "pending",
      color: ACCENT,
      label: t(`${NS}.pendingOrders`),
      value: model.pending,
      note: t(`${NS}.spreadOverShops`, { count: model.shops.filter((x) => x.pending > 0).length }),
    },
    { key: "inquiry", color: WARN, label: t(`${NS}.inquiries`), value: inquiry },
    {
      key: "reviews",
      color: INFO,
      label: t(`${NS}.reviews`),
      hint: t(`${NS}.reviewsRange`),
      value: model.reviews,
      note: t(`${NS}.reviewSplit`, {
        product: fmtNullable(t, model.productReviews),
        shop: fmtNullable(t, model.shopReviews),
      }),
    },
  ];

  return (
    <div className="flex min-w-0 flex-col justify-center gap-2.5 border-b border-theme-300/30 p-4 @2xl:border-b-0 @2xl:border-r dark:border-white/10">
      <span className="text-[10.5px] font-bold tracking-wide text-theme-700 dark:text-theme-200">
        {t(`${NS}.openTotal`)}
      </span>
      <span className="flex items-baseline gap-1.5">
        <span
          data-testid="hero-total"
          className="text-[42px] font-extrabold leading-[0.9] tabular-nums text-theme-900 dark:text-theme-50"
        >
          {fmtNullable(t, total)}
        </span>
        <span className="text-[13px] font-bold text-theme-600 dark:text-theme-300">{t(`${NS}.unit`)}</span>
      </span>
      {model.totalPartial ? (
        <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-300">
          {t(`${NS}.totalExcludesUnknown`)}
        </span>
      ) : null}
      <span className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-theme-300/40 dark:bg-white/10">
        {parts.map((part) => (
          <span
            key={part.key}
            className="block rounded-full"
            style={{ width: pct(part.value), backgroundColor: part.color }}
          />
        ))}
      </span>
      {detailed ? (
        <span className="grid grid-cols-[auto_auto_minmax(0,1fr)] items-baseline gap-x-2.5 gap-y-1.5 text-[11px]">
          {parts.map((part) => (
            <Fragment key={part.key}>
              <span
                data-testid="hero-part"
                data-part={part.key}
                className="flex items-center gap-1.5 font-medium text-theme-700 dark:text-theme-200"
              >
                <span className="h-2 w-2 shrink-0 rounded-[3px]" style={{ backgroundColor: part.color }} />
                {part.label}
                {part.hint ? <span className="text-theme-600 dark:text-theme-300">{part.hint}</span> : null}
              </span>
              <span className="text-right text-[14px] font-extrabold leading-none tabular-nums text-theme-900 dark:text-theme-50">
                {fmtNullable(t, part.value)}
              </span>
              <span className="truncate text-[10px] font-medium tabular-nums text-theme-600 dark:text-theme-300">
                {part.note || ""}
              </span>
            </Fragment>
          ))}
        </span>
      ) : (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium text-theme-700 dark:text-theme-200">
          {parts.map((part) => (
            <span key={part.key} className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-[3px]" style={{ backgroundColor: part.color }} />
              {part.label} {fmtNullable(t, part.value)}
            </span>
          ))}
        </span>
      )}
      {model.lastError ? (
        <span className="font-mono text-[10.5px] font-medium text-rose-600 dark:text-rose-300">{model.lastError}</span>
      ) : null}
    </div>
  );
}

// The hero's right side while the list of inquiries can be read: the only place the main view
// counts them. How many wait; how many 楽天 itself counts as overdue (`overdue`, from the
// attention snapshot; null when unknown) and how many are Mercari's; how the waits split, as
// one bar and its three groups; a block per topic in the topic's colour; the shops that could
// not be read. The list itself lives on a tab of its own (a widget with view: inquiries); when
// the board says which tab that is, the button opens it.
function HeroInquiries({ model, overdue, onOpenList, t }) {
  const allRead = model.sourceProblems.length === 0;

  return (
    <div data-testid="inquiry-summary" className="flex min-w-0 flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-[12px] font-bold text-theme-800 dark:text-theme-100">
          {t(`${NS}.openInquiries.title`)}
        </span>
        <span className="ml-auto flex items-center gap-2.5">
          <span title={model.generatedAtJST || undefined} className={`text-[10px] font-medium tabular-nums ${INK_3}`}>
            {updatedText(model, t)}
          </span>
          {onOpenList ? (
            <button
              type="button"
              onClick={onOpenList}
              className="inline-flex items-center gap-1 rounded-full border border-theme-300/50 px-2.5 py-1 text-[10.5px] font-bold text-theme-600 transition-colors hover:border-theme-400 hover:bg-theme-200/40 dark:border-theme-600/50 dark:text-theme-200 dark:hover:bg-white/10"
            >
              {t(`${NS}.openInquiries.openList`)}
              <StrokeIcon size={11} strokeWidth={2.4} d="m9 6 6 6-6 6" />
            </button>
          ) : null}
        </span>
      </div>
      <div className="flex flex-wrap items-end gap-x-3 gap-y-1.5">
        <span className="flex items-baseline gap-1">
          <span
            data-testid="inquiries-waiting"
            className={`text-[30px] font-extrabold leading-[0.9] tabular-nums ${INK}`}
          >
            {fmtNullable(t, model.waitingCount)}
          </span>
          <span className={`text-[11px] font-bold ${INK_3}`}>{t(`${NS}.unit`)}</span>
        </span>
        <span className={`flex flex-wrap items-center gap-x-1.5 gap-y-1 pb-px text-[10.5px] font-semibold ${INK_2}`}>
          <span
            data-testid="inquiry-overdue"
            title={t(`${NS}.openInquiries.overdueHint`)}
            className={
              overdue > 0
                ? `inline-flex rounded-md border px-1.5 py-px font-extrabold tabular-nums ${RATING_TONE[1]}`
                : `tabular-nums ${INK_3}`
            }
          >
            {t(`${NS}.overdue`)} {fmtNullable(t, overdue)} {t(`${NS}.unit`)}
          </span>
          {model.mercariCount > 0 ? (
            <>
              <Dot />
              <span data-testid="inquiry-mercari-share" className="tabular-nums">
                {t(`${NS}.mercariShare`, { count: fmt(t, model.mercariCount) })}
              </span>
            </>
          ) : null}
        </span>
      </div>
      {model.buckets && model.waitingCount > 0 ? (
        <div className="flex flex-col gap-1.5">
          <WaitSplit buckets={model.buckets} thick t={t} />
          <WaitBuckets model={model} t={t} />
        </div>
      ) : null}
      {model.waiting.length > 0 ? (
        <div data-testid="inquiry-lane-counts" className="grid grid-cols-2 gap-2 @5xl:grid-cols-4">
          {model.lanes.map((lane) => (
            <span
              key={lane.topic}
              data-topic={lane.topic}
              className={`flex min-w-0 items-center gap-1.5 rounded-lg border px-2 py-1.5 ${TOPIC_TONE[lane.topic].band}`}
            >
              <span className={`inline-flex shrink-0 ${TOPIC_TONE[lane.topic].icon}`}>
                <StrokeIcon size={15} d={TOPIC_ICON[lane.topic]} />
              </span>
              <span className={`min-w-0 flex-1 truncate text-[11px] font-bold ${INK}`}>
                {t(`${NS}.openInquiries.topic.${lane.topic}`)}
              </span>
              <span className={`text-[17px] font-extrabold leading-none tabular-nums ${INK}`}>
                {fmt(t, lane.count)}
              </span>
            </span>
          ))}
        </div>
      ) : null}
      {/* all clear only when every shop was read: a shop that failed may still hold some */}
      {model.waiting.length === 0 && model.waitingCount === 0 && allRead ? (
        <span className="text-[10.5px] font-bold text-emerald-700 dark:text-emerald-300">
          {t(`${NS}.openInquiries.none`)}
        </span>
      ) : null}
      <SourceProblems model={model} t={t} />
    </div>
  );
}

// Inquiries waiting for a reply, in four lanes by the category the customer picked, so that
// whoever handles deliveries or returns finds their own without reading the rest. Below them,
// a quieter check list of threads closed without a reply. This is the whole of a widget with
// view: inquiries, which a board puts on a tab of its own.
function OpenInquiries({ model, onRefresh, t }) {
  const [closedOpen, setClosedOpen] = useState(false);
  const [openIds, setOpenIds] = useState(() => new Set());
  const toggle = useMemo(() => toggleIn(setOpenIds), []);

  const hasClosed = model.closedNoReplyCount > 0;
  const allRead = model.sourceProblems.length === 0;

  return (
    <section data-testid="open-inquiries" className="flex flex-col px-0.5">
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-1.5">
          <h2 className="text-[12px] font-bold text-theme-800 dark:text-theme-100">{t(`${NS}.openInquiries.title`)}</h2>
          <span className="flex items-baseline gap-0.5">
            <span data-testid="inquiries-waiting" className={`text-[20px] font-extrabold leading-none ${INK}`}>
              {fmtNullable(t, model.waitingCount)}
            </span>
            <span className={`text-[10px] font-bold ${INK_3}`}>{t(`${NS}.unit`)}</span>
          </span>
          <WaitBuckets model={model} t={t} />
        </div>
        <span className="flex items-center gap-2.5">
          <span title={model.generatedAtJST || undefined} className={`text-[10px] font-medium tabular-nums ${INK_3}`}>
            {updatedText(model, t)}
          </span>
          {onRefresh ? <RefreshButton onRefresh={onRefresh} t={t} /> : null}
        </span>
      </div>
      {model.waiting.length > 0 ? (
        <div className={`${INQUIRY_GRID} gap-y-5 pt-3`}>
          {model.lanes.map((lane) => (
            <InquiryLane key={lane.topic} lane={lane} allRead={allRead} openIds={openIds} onToggle={toggle} t={t} />
          ))}
        </div>
      ) : null}
      {/* all clear only when every shop was read: a shop that failed may still hold some */}
      {model.waiting.length === 0 && model.waitingCount === 0 && allRead ? (
        <div className="pt-3 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
          {t(`${NS}.openInquiries.none`)}
        </div>
      ) : null}
      {!allRead || hasClosed ? (
        <div
          className={`mt-3 flex min-h-[32px] flex-wrap items-center justify-between gap-x-5 border-t text-[10.5px] font-semibold ${HAIRLINE} ${INK_2}`}
        >
          <SourceProblems model={model} t={t} />
          {/* a check list, not an alarm: folded and toned down */}
          {hasClosed ? (
            <button
              type="button"
              onClick={() => setClosedOpen((prev) => !prev)}
              aria-expanded={closedOpen}
              className="ml-auto inline-flex min-h-[32px] items-center gap-1 hover:text-theme-900 dark:hover:text-theme-50"
            >
              {t(`${NS}.openInquiries.closedNoReply`, {
                hours: model.closedWindowHours ?? DASH,
                count: model.closedNoReplyCount,
              })}
              <span className={`inline-flex transition-transform ${closedOpen ? "rotate-90" : ""}`}>
                <StrokeIcon size={12} strokeWidth={2.4} d="m9 6 6 6-6 6" />
              </span>
            </button>
          ) : null}
        </div>
      ) : null}
      {hasClosed && closedOpen ? (
        <div className={`${INQUIRY_GRID} gap-y-2 pt-1`}>
          {model.closedNoReply.map((item) => (
            <InquiryRow key={item.key} item={item} open={openIds.has(item.key)} onToggle={toggle} closed t={t} />
          ))}
        </div>
      ) : null}
    </section>
  );
}

function LoadingSkeleton() {
  return (
    <div className="@container flex w-full min-w-0 flex-col gap-3 p-1.5">
      <div className="flex items-center justify-between px-0.5">
        <div className="h-4 w-28 animate-pulse rounded bg-theme-300/30 dark:bg-theme-700/30" />
        <div className="h-6 w-40 animate-pulse rounded bg-theme-300/30 dark:bg-theme-700/30" />
      </div>
      <div className="h-28 w-full animate-pulse rounded-2xl bg-theme-200/30 dark:bg-white/10" />
      <div className="h-24 w-full animate-pulse rounded-2xl bg-theme-200/30 dark:bg-white/10" />
    </div>
  );
}

export default function Component({ service }) {
  const { t, i18n } = useTranslation();
  const { widget } = service;
  const refreshInterval = Math.max(1000, Number(widget.refreshInterval) || DEFAULT_REFRESH_INTERVAL);
  const [ratingFilter, setRatingFilter] = useState(0); // 0 = all
  const [feedExpanded, setFeedExpanded] = useState(false);
  const [openReviews, setOpenReviews] = useState(() => new Set());

  // A widget with view: inquiries is the list of inquiries alone, on a tab of its own, and
  // reads nothing else. The main view counts them in its hero and can open that tab.
  const listOnly = widget.view === "inquiries";
  const tabs = useContext(TabContext);
  const { data, error, mutate } = useWidgetAPI(widget, listOnly ? "" : "attention", { refreshInterval });
  const { data: logos } = useWidgetAPI(widget, "logos", { refreshInterval: LOGO_REFRESH_INTERVAL });
  // Its error never reaches the widget: a backend without the endpoint just hides the section.
  // A failed re-read hides it too, since SWR would otherwise keep showing the last list as current.
  const {
    data: inquiriesData,
    error: inquiriesError,
    mutate: mutateInquiries,
  } = useWidgetAPI(widget, "inquiries", { refreshInterval });
  const model = useMemo(() => buildAttentionModel(data, logos), [data, logos]);
  const inquiries = useMemo(
    () => (inquiriesError ? null : buildInquiriesModel(inquiriesData, logos)),
    [inquiriesData, inquiriesError, logos],
  );
  // The daily report heads the list's tab, and its figures sit under the hero on the main
  // view. No report yet (or an older backend) leaves it out.
  const { data: reportData, error: reportError } = useWidgetAPI(widget, "audit", {
    refreshInterval: REPORT_REFRESH_INTERVAL,
  });
  const reportLang = normalizeLang(i18n?.language) || "ja";
  const report = useMemo(
    () => (reportError ? null : buildReportModel(reportData, reportLang)),
    [reportData, reportError, reportLang],
  );

  const handleRefresh = useCallback(
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      // re-reads the snapshots only — never triggers an RMS refresh
      mutate();
      mutateInquiries();
    },
    [mutate, mutateInquiries],
  );

  const inquiriesTab = widget.inquiriesTab ? slugifyAndEncode(widget.inquiriesTab) : "";
  const setActiveTab = tabs?.setActiveTab;
  // the same two steps a click on the tab itself takes, then back to the top: the board scrolls
  // inside #inner_wrapper, which would otherwise keep the depth of this button on the new tab
  const openInquiriesTab = useCallback(() => {
    setActiveTab(inquiriesTab);
    window.location.hash = `#${inquiriesTab}`;
    const scroller = document.getElementById("inner_wrapper") || document.scrollingElement;
    if (scroller) scroller.scrollTop = 0;
  }, [setActiveTab, inquiriesTab]);

  // A narrower filter shows fewer items, so a previous "show all" would silently swallow itself.
  const handleFilter = useCallback((star) => {
    setRatingFilter(star);
    setFeedExpanded(false);
  }, []);

  const toggleReview = useCallback((id) => {
    setOpenReviews((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) {
        next.add(id);
      }

      return next;
    });
  }, []);

  if (listOnly) {
    // here the list is the widget, so a failed read is the widget's error
    if (inquiriesError) {
      return <Container service={service} error={inquiriesError} />;
    }

    return (
      <Container service={service}>
        {inquiries ? (
          <div className="@container flex w-full min-w-0 flex-col p-1.5">
            {report ? <ReportSummaryCard model={report} /> : null}
            <OpenInquiries model={inquiries} onRefresh={handleRefresh} t={t} />
          </div>
        ) : (
          <LoadingSkeleton />
        )}
      </Container>
    );
  }

  if (error) {
    return <Container service={service} error={error} />;
  }

  if (!model) {
    return (
      <Container service={service}>
        <LoadingSkeleton />
      </Container>
    );
  }

  const tone = toneOf(model.status);
  const cardCls = "rounded-2xl border border-theme-300/40 bg-theme-200/30 dark:border-theme-600/40 dark:bg-white/10";
  const matching =
    ratingFilter === 0 ? model.recentReviews : model.recentReviews.filter((r) => r.rating === ratingFilter);
  const feed = feedExpanded ? matching : matching.slice(0, FEED_PREVIEW_COUNT);
  const hiddenCount = matching.length - feed.length;
  const openList = inquiriesTab && setActiveTab ? openInquiriesTab : null;

  return (
    <Container service={service}>
      <div className="@container flex w-full min-w-0 flex-col gap-3 p-1.5">
        {/* header */}
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <ClipboardIcon />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-bold text-theme-900 dark:text-theme-50">{t(`${NS}.title`)}</span>
              <span className="text-[10px] font-semibold tracking-[0.06em] text-theme-600 dark:text-theme-300">
                {t(`${NS}.subtitle`, { count: model.shopCount })}
              </span>
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            {model.partial ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/10 px-2 py-0.5 text-[10.5px] font-bold text-amber-600 dark:text-amber-300">
                {t(`${NS}.partial`)}
              </span>
            ) : null}
            <span className="flex flex-col items-end leading-tight">
              <span className="text-[9px] font-bold tracking-[0.14em] text-theme-600 dark:text-theme-300">
                {t(`${NS}.snapshot`)}
              </span>
              <span className="text-[12px] font-semibold tabular-nums text-theme-800 dark:text-theme-100">
                {model.generatedAtJST || DASH}
              </span>
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${tone.pill}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
              {statusLabel(t, model.status)}
            </span>
            <RefreshButton onRefresh={handleRefresh} t={t} />
          </div>
        </div>

        {/* source freshness — mainMenu + reviews, always visible */}
        <div className="flex flex-wrap gap-2 px-0.5">
          <SourceChip name={t(`${NS}.sourceMainMenu`)} source={model.sources.mainMenu} t={t} />
          <SourceChip name={t(`${NS}.sourceReviews`)} source={model.sources.reviews} t={t} />
          {model.sources.mercariInquiries ? (
            <SourceChip name={t(`${NS}.sourceMercari`)} source={model.sources.mercariInquiries} t={t} />
          ) : null}
        </div>

        {/* hero: the total, then the inquiries; without their list, the three tiles */}
        <section className={`grid grid-cols-1 @2xl:grid-cols-[340px_minmax(0,1fr)] ${cardCls}`}>
          <HeroTotal
            model={model}
            inquiryCount={inquiries ? waitingWithUnread(inquiries, model.shops) : null}
            detailed={Boolean(inquiries)}
            t={t}
          />
          {inquiries ? (
            <div className="flex min-w-0 flex-col justify-center p-4">
              <HeroInquiries model={inquiries} overdue={model.overdue} onOpenList={openList} t={t} />
            </div>
          ) : (
            <div className="grid min-w-0 grid-cols-1 gap-3 p-4 @lg:grid-cols-3">
              <KpiCard
                label={t(`${NS}.pendingOrders`)}
                value={fmtNullable(t, model.pending)}
                sub={t(`${NS}.spreadOverShops`, { count: model.shops.filter((x) => x.pending > 0).length })}
              />
              <KpiCard
                label={t(`${NS}.inquiries`)}
                value={fmtNullable(t, model.inquiry)}
                sub={`${t(`${NS}.overdue`)} ${fmtNullable(t, model.overdue)} ${t(`${NS}.unit`)}${
                  model.mercari ? ` · ${t(`${NS}.mercariShare`, { count: fmtNullable(t, model.mercari.inquiry) })}` : ""
                }`}
                subAlert={model.overdue > 0}
              />
              <KpiCard
                label={t(`${NS}.reviews`)}
                hint={t(`${NS}.reviewsRange`)}
                value={fmtNullable(t, model.reviews)}
                sub={t(`${NS}.reviewSplit`, {
                  product: fmtNullable(t, model.productReviews),
                  shop: fmtNullable(t, model.shopReviews),
                })}
              />
            </div>
          )}
        </section>

        {/* the latest daily report: under the hero, with its own button into the inquiry tab,
            named like the hero's; without the list (an older backend) it stands on its own */}
        {report && inquiries ? (
          <section className={`px-3 pb-3 pt-2.5 ${cardCls}`}>
            <ReportSummaryCard
              model={report}
              embedded
              onOpen={openList}
              openLabel={t(`${NS}.openInquiries.openList`)}
            />
          </section>
        ) : null}
        {report && !inquiries ? (
          <ReportSummaryCard model={report} compact className={cardCls} onOpen={openList} />
        ) : null}

        {/* per-shop board: a card for each shop with something to handle, the rest on one line */}
        {model.shops.length > 0 ? (
          <>
            <div className="flex items-baseline justify-between gap-2 px-0.5">
              <span className="flex min-w-0 items-baseline gap-2">
                <span className="text-[12px] font-bold text-theme-800 dark:text-theme-100">{t(`${NS}.byShop`)}</span>
                <span className="text-[10.5px] font-semibold tabular-nums text-theme-600 dark:text-theme-300">
                  {t(`${NS}.covered`, { covered: model.coveredShopCount, total: model.shopCount })}
                </span>
              </span>
              <span className="hidden text-[10px] font-medium text-theme-600 dark:text-theme-300 @lg:inline">
                {t(`${NS}.statusRule`)}
              </span>
            </div>
            <section className={`flex flex-col gap-2.5 p-3 ${cardCls}`}>
              {model.activeShops.length > 0 ? (
                <div className="grid grid-cols-1 gap-2.5 @md:grid-cols-2 @4xl:grid-cols-3 @6xl:grid-cols-4">
                  {model.activeShops.map((shop) => (
                    <ShopCard key={shop.key} shop={shop} t={t} />
                  ))}
                </div>
              ) : null}
              {model.quietShops.length > 0 ? <QuietShops shops={model.quietShops} t={t} /> : null}
            </section>
          </>
        ) : null}

        {/* low-rating unreplied reviews (read-only; no outbound links by design) */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
          <span className="text-[12px] font-bold text-theme-800 dark:text-theme-100">
            {t(`${NS}.reviewFeed`)}{" "}
            <span className="text-[10px] font-medium text-theme-600 dark:text-theme-300">
              · {t(`${NS}.reviewFeedNote`)}
            </span>
          </span>
          <span className="flex items-center gap-1.5">
            {[
              // the true count, matching the headline — the feed itself may hold fewer rows
              { k: 0, label: `${t(`${NS}.all`)} ${fmtNullable(t, model.reviews)}` },
              ...model.ratings.map((r) => ({ k: r.star, label: `${r.star}★ ${fmtNullable(t, r.n)}` })),
            ].map((c) => (
              <button
                key={c.k}
                type="button"
                onClick={() => handleFilter(c.k)}
                className={`rounded-full border px-2.5 py-1 text-[10.5px] font-bold tabular-nums transition-colors ${
                  ratingFilter === c.k
                    ? "border-theme-900 bg-theme-900 text-theme-50 dark:border-theme-50 dark:bg-theme-50 dark:text-theme-900"
                    : "border-theme-300/50 text-theme-600 hover:border-theme-400 dark:border-theme-600/50 dark:text-theme-300"
                }`}
              >
                {c.label}
              </button>
            ))}
          </span>
        </div>
        <section className="grid grid-cols-1 gap-3 @lg:grid-cols-2 @2xl:grid-cols-3">
          {feed.map((rv) => {
            const open = openReviews.has(rv.id);

            return (
              <button
                key={rv.id}
                type="button"
                onClick={() => toggleReview(rv.id)}
                aria-expanded={open}
                title={open ? t(`${NS}.collapseReview`) : t(`${NS}.expandReview`)}
                className="flex min-w-0 flex-col gap-1.5 rounded-xl border border-theme-300/40 bg-theme-200/30 p-3 text-left transition-colors hover:border-theme-400/60 dark:border-theme-600/40 dark:bg-white/10 dark:hover:border-theme-500/60"
              >
                <span className="flex w-full items-center gap-2">
                  <span
                    className={`inline-flex rounded-md border px-1.5 py-px text-[10.5px] font-extrabold tabular-nums ${RATING_TONE[rv.rating]}`}
                  >
                    {rv.rating}★
                  </span>
                  <span className="rounded bg-theme-300/40 px-1.5 py-px text-[9.5px] font-bold text-theme-600 dark:bg-white/10 dark:text-theme-300">
                    {t(`${NS}.reviewType.${rv.type === "product" ? "product" : "shop"}`)}
                  </span>
                  <ShopLogo name={rv.shop} url={rv.logoUrl} size={13} />
                  <span className="truncate text-[11px] font-bold text-theme-800 dark:text-theme-100">{rv.shop}</span>
                  <span className="ml-auto shrink-0 text-[9.5px] font-medium tabular-nums text-theme-600 dark:text-theme-300">
                    {rv.postedAtJST}
                  </span>
                </span>
                {/* the management number identifies the item without eating the card */}
                <span className="w-full truncate font-mono text-[11px] font-semibold text-theme-900 dark:text-theme-50">
                  {rv.itemNo || t(`${NS}.noItem`)}
                </span>
                <span
                  className={`text-[11px] leading-relaxed text-theme-700 dark:text-theme-200 ${open ? "" : "line-clamp-2"}`}
                >
                  {rv.excerpt}
                </span>
              </button>
            );
          })}
          {feed.length === 0 ? (
            <div className="col-span-full flex flex-col items-center gap-1.5 rounded-xl border border-dashed border-theme-300/60 bg-theme-200/20 p-6 dark:border-theme-600/60 dark:bg-white/[0.03]">
              <span className="text-[12.5px] font-bold text-theme-700 dark:text-theme-200">
                {model.sources?.reviews?.ok === false ? t(`${NS}.reviewsUnavailable`) : t(`${NS}.reviewsNone`)}
              </span>
              <span className="text-[11px] font-medium text-theme-600 dark:text-theme-300">
                {model.sources?.reviews?.ok === false ? t(`${NS}.reviewsUnavailableNote`) : t(`${NS}.reviewsNoneNote`)}
              </span>
            </div>
          ) : null}
        </section>
        <div className="flex flex-col items-center gap-1.5">
          {hiddenCount > 0 || feedExpanded ? (
            <button
              type="button"
              onClick={() => setFeedExpanded((prev) => !prev)}
              className="rounded-full border border-theme-300/50 px-3.5 py-1 text-[10.5px] font-bold text-theme-600 transition-colors hover:border-theme-400 hover:bg-theme-200/40 dark:border-theme-600/50 dark:text-theme-300 dark:hover:bg-white/10"
            >
              {feedExpanded ? t(`${NS}.showLess`) : t(`${NS}.showMore`, { count: hiddenCount })}
            </button>
          ) : null}
          {/* without this the feed reads as the complete list once it is fully expanded */}
          {model.reviewsTruncated ? (
            <span className="text-[10px] font-medium text-theme-600 dark:text-theme-300">
              {t(`${NS}.feedTruncated`, { shown: model.feedCount, total: fmtNullable(t, model.reviews) })}
            </span>
          ) : null}
        </div>
      </div>
    </Container>
  );
}
