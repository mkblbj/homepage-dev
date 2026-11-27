// Display helpers for the GPT quota card. Pure, so the same numbers render on the server and in tests.

export const DASH = "—";

// 70% / 90% are the points where people should start to pace themselves / stop for the week.
export function toneFor(account) {
  if (!account || account.status === "error") return "muted";
  const pct = account.usedPercent ?? 0;
  if (account.limitReached || pct >= 90) return "danger";
  if (pct >= 70) return "warn";
  return "ok";
}

export const TONE_CLASSES = {
  ok: { bar: "bg-blue-400", text: "text-blue-600 dark:text-blue-300" },
  warn: { bar: "bg-amber-500", text: "text-amber-700 dark:text-amber-400" },
  danger: { bar: "bg-rose-500", text: "text-rose-600 dark:text-rose-300" },
  muted: { bar: "bg-theme-400", text: "text-theme-500 dark:text-theme-400" },
};

// A sliver of bar stays visible at 0% so the track never reads as "no data".
export function barWidth(usedPercent) {
  if (typeof usedPercent !== "number") return "0%";
  return `${Math.max(2, Math.min(100, usedPercent))}%`;
}

export function formatPercent(usedPercent) {
  if (typeof usedPercent !== "number") return DASH;
  return `${Math.round(usedPercent)}%`;
}

// ja / zh compact notation gives 万・億 (1.28億, 720万); English gives 128.4M.
export function formatTokens(value, locale) {
  if (typeof value !== "number" || !Number.isFinite(value)) return DASH;
  // three figures are enough at a glance: "9940万", not "9943.25万"
  return new Intl.NumberFormat(locale, { notation: "compact", maximumSignificantDigits: 3 }).format(value);
}

export function formatUsd(value, locale) {
  if (typeof value !== "number" || !Number.isFinite(value)) return DASH;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: value >= 1000 ? 0 : 2,
    maximumFractionDigits: value >= 1000 ? 0 : 2,
  }).format(value);
}

// "12/2(水) 07:00" in Japanese
export function formatResetTime(iso, locale, timeZone) {
  const date = iso ? new Date(iso) : null;
  if (!date || Number.isNaN(date.getTime())) return DASH;
  return new Intl.DateTimeFormat(locale, {
    month: "numeric",
    day: "numeric",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  }).format(date);
}

export function formatClock(iso, locale, timeZone) {
  const date = iso ? new Date(iso) : null;
  if (!date || Number.isNaN(date.getTime())) return DASH;
  return new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone }).format(
    date,
  );
}

export function formatDay(iso, locale, timeZone) {
  const date = iso ? new Date(iso) : null;
  if (!date || Number.isNaN(date.getTime())) return DASH;
  return new Intl.DateTimeFormat(locale, { month: "numeric", day: "numeric", timeZone }).format(date);
}

// Splits the time left until a reset into whole days / hours / minutes; null once it has passed.
export function timeLeft(iso, now) {
  const end = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(end) || !now) return null;
  const minutes = Math.floor((end - now.getTime()) / 60000);
  if (minutes < 0) return null;
  return { days: Math.floor(minutes / 1440), hours: Math.floor((minutes % 1440) / 60), minutes: minutes % 60 };
}

export function minutesSince(iso, now) {
  const start = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(start) || !now) return null;
  return Math.max(0, Math.floor((now.getTime() - start) / 60000));
}

// The pill on narrow screens shows the account closest to its limit.
export function leadAccount(accounts) {
  const list = Array.isArray(accounts) ? accounts : [];
  return list.reduce((lead, a) => ((a.usedPercent ?? -1) > (lead?.usedPercent ?? -1) ? a : lead), list[0] ?? null);
}
