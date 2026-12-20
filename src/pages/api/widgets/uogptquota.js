import { buildQuotaSummary, selectAccounts } from "components/widgets/uogptquota/quota-model";
import { getPrivateWidgetOptions } from "utils/config/widget-helpers";
import createLogger from "utils/logger";
import { httpProxy } from "utils/proxy/http";

const logger = createLogger("uogptquota");

// a CPR that accepts the connection but never answers must not hang the header
const CPR_TIMEOUT = 8000;

// The account list is a cheap read of CPR's own snapshot. Forecasts are computed per account,
// personal-info goes all the way to OpenAI on every call, and the per-account cost total scans
// a year of records — those are kept much longer.
const TTL = {
  accounts: 20 * 1000,
  forecast: 5 * 60 * 1000,
  profile: 30 * 60 * 1000,
  cost: 30 * 60 * 1000,
  failure: 60 * 1000,
};

const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

const cache = new Map();

export function resetCprCache() {
  cache.clear();
}

function remember(key, ttl, load) {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.promise;

  const promise = load();
  cache.set(key, { promise, expires: Date.now() + ttl });
  promise.catch(() => cache.delete(key));
  return promise;
}

// Optional extras never fail the card: a failure shows as an empty figure and is retried after a minute.
function rememberOptional(key, ttl, load) {
  return remember(key, ttl, load).catch((err) => {
    logger.warn("CPR %s unavailable: %s", key.split("|").slice(1).join(" "), err.message);
    cache.set(key, { promise: Promise.resolve(null), expires: Date.now() + TTL.failure });
    return null;
  });
}

function parseBody(body) {
  if (body && typeof body === "object" && !Buffer.isBuffer(body)) return body;
  try {
    return JSON.parse(Buffer.isBuffer(body) ? body.toString() : String(body));
  } catch {
    return null;
  }
}

async function cprGet(base, apiKey, path, query) {
  const url = `${base}${path}?${new URLSearchParams(query).toString()}`;
  let timer;
  const timedOut = new Promise((resolve) => {
    timer = setTimeout(() => resolve([504, null, null]), CPR_TIMEOUT);
  });
  const [status, , body] = await Promise.race([
    httpProxy(url, { method: "GET", headers: { "x-api-key": apiKey, accept: "application/json" } }),
    timedOut,
  ]).finally(() => clearTimeout(timer));

  const parsed = parseBody(body);
  if (status !== 200 || !parsed || parsed.code !== 200) {
    throw new Error(`${path} answered ${status}${parsed?.code ? ` (${parsed.code})` : ""}`);
  }
  return parsed.data;
}

export default async function handler(req, res) {
  const { index } = req.query;
  const { url, apiKey, accounts: accountFilter } = (await getPrivateWidgetOptions("uogptquota", index)) ?? {};

  if (!url || !apiKey) {
    return res.status(400).json({ error: "Missing CPR url or apiKey" });
  }

  const base = String(url).replace(/\/+$/, "");
  const get = (path, query) => () => cprGet(base, apiKey, path, query);

  let page;
  try {
    page = await remember(
      `${base}|accounts`,
      TTL.accounts,
      get("/api/admin/accounts", { page: "1", pageSize: "200", provider: "openai" }),
    );
  } catch (err) {
    logger.error("CPR accounts request failed: %s", err.message);
    return res.status(502).json({ error: "CPR unavailable" });
  }

  const accounts = selectAccounts(page?.items, accountFilter);

  const [forecastList, profileList, cost] = await Promise.all([
    Promise.all(
      accounts.map((a) =>
        rememberOptional(
          `${base}|forecast|${a.id}`,
          TTL.forecast,
          get("/api/admin/accounts/quota-forecast", { accountId: a.id }),
        ),
      ),
    ),
    Promise.all(
      accounts.map((a) =>
        a.capabilities?.profile === false
          ? null
          : rememberOptional(
              `${base}|profile|${a.id}`,
              TTL.profile,
              get("/api/admin/accounts/personal-info", { accountId: a.id }),
            ),
      ),
    ),
    rememberOptional(`${base}|cost`, TTL.cost, () => {
      const end = new Date();
      return cprGet(base, apiKey, "/api/admin/usage/insights/diagnostics", {
        dimension: "account",
        provider: "openai",
        startTime: new Date(end.getTime() - YEAR_MS).toISOString(),
        endTime: end.toISOString(),
      });
    }),
  ]);

  const byId = (list) => Object.fromEntries(accounts.map((a, i) => [a.id, list[i]]));

  res.setHeader("Cache-Control", "no-store");
  return res.status(200).json(
    buildQuotaSummary({
      accounts,
      accountFilter,
      forecasts: byId(forecastList),
      profiles: byId(profileList),
      cost,
      now: new Date(),
    }),
  );
}
