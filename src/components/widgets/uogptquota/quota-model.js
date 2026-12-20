// Turns CPR (codex-proxy-rs) admin responses into the few numbers the header card shows.
// Everything here is pure so the API route stays thin; nothing that identifies an
// account (email, upstream ids, tokens) may leave this module.

const WEEK_SECONDS = 604800;

// CPR renders reset times as "YYYY-MM-DD HH:mm:ss" in its host.timezone (Asia/Tokyo on this deployment).
const DISPLAY_TIME = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/;

export function parseCprDisplayTime(display, offset = "+09:00") {
  const match = DISPLAY_TIME.exec(String(display ?? "").trim());
  if (!match) return null;
  const [, y, mo, d, h, mi, s] = match;
  const date = new Date(`${y}-${mo}-${d}T${h}:${mi}:${s}${offset}`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

// The weekly window is the account-wide bucket lasting seven days; plans without one fall back
// to their longest account-wide window so the card still shows something meaningful.
export function pickWeeklyWindow(windows) {
  const accountWide = (Array.isArray(windows) ? windows : []).filter((w) => w && w.accountWide);
  const weekly = accountWide.find((w) => w.windowSeconds === WEEK_SECONDS);
  if (weekly) return weekly;
  return accountWide.reduce((best, w) => ((w.windowSeconds ?? 0) > (best?.windowSeconds ?? -1) ? w : best), null);
}

const EMAIL_LIKE = /@/;

// The homepage is seen by everyone in the office: an account named after its login email
// is shown as a numbered account instead.
export function safeAccountName(name) {
  const trimmed = typeof name === "string" ? name.trim() : "";
  if (!trimmed || EMAIL_LIKE.test(trimmed)) return null;
  return trimmed.slice(0, 40);
}

function finiteNumber(value) {
  const n = typeof value === "string" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
}

function addNullable(a, b) {
  if (a === null) return b;
  if (b === null) return a;
  return a + b;
}

function sumOf(values) {
  return values.reduce((total, v) => addNullable(total, finiteNumber(v)), null);
}

export function usdFromCosts(costs) {
  const usd = (Array.isArray(costs) ? costs : []).filter((c) => c && c.currency === "USD");
  return sumOf(usd.map((c) => c.estimatedAmount));
}

function roundUsd(value) {
  return value === null ? null : Math.round(value * 10000) / 10000;
}

export function weeklyForecast(forecastData) {
  const forecasts = Array.isArray(forecastData?.forecasts) ? forecastData.forecasts : [];
  const weekly = forecasts.find((f) => f && f.period === "weekly");
  if (!weekly) return null;
  return {
    tokens: finiteNumber(weekly.estimatedTokens),
    usd: finiteNumber(weekly.estimatedUsd),
  };
}

export function isActiveAccount(account) {
  return Boolean(account) && account.enabled !== false && account.status !== "disabled";
}

// Only subscription accounts have a quota. CPR's API-key accounts have none, and their usage
// figure counts everything since the key was added, so it can't join "this week".
export function isQuotaAccount(account) {
  return isActiveAccount(account) && account.capabilities?.quota !== false;
}

// widgets.yaml `accounts`: names as set in CPR, or part of the login email. YAML reads an
// unquoted 0406 as the number 406, so numbers are taken as written digits.
function filterTerms(filter) {
  const list = Array.isArray(filter) ? filter : [filter];
  return list
    .filter((term) => typeof term === "string" || typeof term === "number")
    .map((term) => String(term).trim().toLowerCase())
    .filter(Boolean);
}

export function matchesAccountFilter(account, filter) {
  const terms = filterTerms(filter);
  if (terms.length === 0) return true;
  const name = typeof account?.name === "string" ? account.name.trim().toLowerCase() : "";
  const email = typeof account?.email === "string" ? account.email.toLowerCase() : "";
  return terms.some((term) => term === name || (email !== "" && email.includes(term)));
}

// Without a filter only accounts CPR is using are shown. An account the filter names is shown
// even while it is switched off in CPR: its quota is still real, and the card says it is paused.
export function selectAccounts(items, filter) {
  const named = filterTerms(filter).length > 0;
  return (Array.isArray(items) ? items : []).filter((account) =>
    named
      ? Boolean(account) && account.capabilities?.quota !== false && matchesAccountFilter(account, filter)
      : isQuotaAccount(account),
  );
}

// CPR counts an account's usage over its weekly quota window only when it has one; otherwise
// the figure covers a five-hour, daily or lifetime span.
function weeklyUsage(account) {
  const usage = account?.usage;
  return usage && usage.windowKind === "weekly" ? usage : {};
}

function accountView(account, timezoneOffset) {
  const window = pickWeeklyWindow(account?.quota?.windows);
  const usedPercent = finiteNumber(window?.usedPercent);
  const limitReached = Boolean(window?.limitReached) || account?.status === "quota_exhausted";
  return {
    name: safeAccountName(account?.name),
    plan: typeof account?.planTypeDisplay === "string" ? account.planTypeDisplay : null,
    usedPercent: usedPercent === null ? null : Math.max(0, Math.min(100, usedPercent)),
    limitReached,
    resetAt: window ? parseCprDisplayTime(window.resetAtDisplay, timezoneOffset) : null,
    status: account?.status === "error" ? "error" : "ok",
    paused: !isActiveAccount(account),
  };
}

/**
 * @param {object} input
 * @param {object[]} input.accounts   items of GET /api/admin/accounts
 * @param {object} input.forecasts    accountId -> data of GET /api/admin/accounts/quota-forecast (or null)
 * @param {object} input.profiles     accountId -> data of GET /api/admin/accounts/personal-info (or null)
 * @param {object|null} input.cost    data of GET /api/admin/usage/insights/diagnostics?dimension=account (or null)
 * @param {string[]|string} [input.accountFilter]  widgets.yaml `accounts`, see matchesAccountFilter
 * @param {Date} input.now
 */
export function buildQuotaSummary({
  accounts,
  accountFilter,
  forecasts = {},
  profiles = {},
  cost = null,
  now,
  timezoneOffset,
}) {
  const active = selectAccounts(accounts, accountFilter);

  const usages = active.map(weeklyUsage);
  const weekCost = sumOf(usages.map((u) => usdFromCosts(u.costs)));
  const weekTokens = sumOf(usages.map((u) => u.totalTokens));

  // An account too early in its week has no forecast yet; its recorded usage is the floor.
  const forecastParts = active.map((a, i) => {
    const f = weeklyForecast(forecasts[a.id]);
    return {
      tokens: f?.tokens ?? finiteNumber(usages[i].totalTokens),
      usd: f?.usd ?? usdFromCosts(usages[i].costs),
      known: f !== null && (f.tokens !== null || f.usd !== null),
    };
  });
  const anyForecast = forecastParts.some((p) => p.known);

  const profileTokens = active.map((a) => profiles[a.id]?.profile?.summary?.totalTextTokens);

  // CPR's records grouped by account, so the total covers only the accounts on the card
  const shownIds = new Set(active.map((a) => a.id));
  const costItems = (Array.isArray(cost?.items) ? cost.items : []).filter((item) => shownIds.has(item?.key));

  return {
    updatedAt: (now ?? new Date()).toISOString(),
    accounts: active.map((a) => accountView(a, timezoneOffset)),
    week: {
      totalTokens: weekTokens,
      inputTokens: sumOf(usages.map((u) => u.inputTokens)),
      cachedInputTokens: sumOf(usages.map((u) => u.cachedInputTokens)),
      outputTokens: sumOf(usages.map((u) => u.outputTokens)),
      costUsd: roundUsd(weekCost),
      forecastTokens: anyForecast ? sumOf(forecastParts.map((p) => p.tokens)) : null,
      forecastUsd: anyForecast ? roundUsd(sumOf(forecastParts.map((p) => p.usd))) : null,
    },
    total: {
      tokens: sumOf(profileTokens),
      costUsd: roundUsd(sumOf(costItems.map((item) => item.estimatedCost))),
      costSince: typeof cost?.analytics?.coverageStart === "string" ? cost.analytics.coverageStart : null,
    },
  };
}
