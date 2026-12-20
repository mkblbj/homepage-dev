// Pure data shaping for the 運営対応 widget's list of inquiries waiting for a reply
// (GET /api/inquiries/open). Same rules as attention-model: null means UNKNOWN and never
// becomes 0. The server computes every wait when it builds the response and the widget
// re-reads it on its refresh interval, so nothing here reads the clock.
//
// The payload carries no buyer name or e-mail, and this model adds no field for them.

import { MERCARI_LOGO } from "../uorakutensales/platform-logos.mjs";

import { isNil } from "./attention-model.mjs";

export const WAIT_WARN_MINUTES = 12 * 60;
export const WAIT_CRITICAL_MINUTES = 24 * 60;
// A wait reads in hours for two days ("26時間" says more than "1日"), in days after that.
const WAIT_DAYS_FROM_MINUTES = 48 * 60;

// The four lanes, in display order. The topic is the category the customer picked on 楽天;
// the server maps it, and nothing here reads the message.
export const TOPICS = ["delivery", "returns", "product", "other"];
// How long a row has waited, as three groups that never overlap, shortest first.
export const BUCKETS = ["normal", "warn", "critical"];
// 楽天's catch-all category: as a tag on a row of the "other" lane it would say nothing.
const CATCH_ALL_CATEGORY = "その他";

const WAITING_KINDS = new Set(["new", "followup"]);
const TYPES = new Set(["order", "item", "shop", "other"]);
const TOPIC_SET = new Set(TOPICS);
const SOURCE_STATUSES = new Set(["stale", "error", "not_ready", "unconfigured"]);
const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
// A product link opens a public shop page and nothing else, whatever the payload says.
const PRODUCT_HOSTS = new Set(["item.rakuten.co.jp", "jp.mercari.com"]);

function toNullableNumber(value) {
  if (isNil(value)) return null;
  const number = Number(value);

  return Number.isFinite(number) ? number : null;
}

/** "normal" under 12 h, "warn" from 12 h, "critical" from 24 h; "unknown" without a wait. */
export function waitBucket(minutes) {
  if (isNil(minutes)) return "unknown";
  if (minutes >= WAIT_CRITICAL_MINUTES) return "critical";
  if (minutes >= WAIT_WARN_MINUTES) return "warn";

  return "normal";
}

/** The wait in its largest whole unit; the component turns it into "X分 / X時間 / X日". */
export function waitParts(minutes) {
  if (isNil(minutes) || minutes < 0) return null;
  if (minutes < 60) return { unit: "minutes", value: Math.floor(minutes) };
  if (minutes < WAIT_DAYS_FROM_MINUTES) return { unit: "hours", value: Math.floor(minutes / 60) };

  return { unit: "days", value: Math.floor(minutes / (24 * 60)) };
}

// closedAt has no JST twin in the contract; formatted like waitingSinceJST ("12/17 17:48").
export function toJSTShort(iso) {
  if (!iso) return null;
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return null;
  const jst = new Date(time + JST_OFFSET_MS);
  const pad = (n) => String(n).padStart(2, "0");

  return `${pad(jst.getUTCMonth() + 1)}/${pad(jst.getUTCDate())} ${pad(jst.getUTCHours())}:${pad(jst.getUTCMinutes())}`;
}

// What staff paste into the back office: the order number, else the item, else the inquiry id.
function referenceOf(item) {
  if (item.orderNumber) return { kind: "order", value: String(item.orderNumber), mono: true };
  if (item.itemNumber) return { kind: "item", value: String(item.itemNumber), mono: true };
  if (item.itemName) return { kind: "item", value: String(item.itemName), mono: false };

  return { kind: "id", value: String(item.id ?? ""), mono: true };
}

function toLogoMap(logos) {
  return new Map((logos?.shops || []).map((shop) => [shop.shopName, shop.logoUrl || null]));
}

export function safeProductUrl(value) {
  try {
    const url = new URL(String(value || ""));

    return url.protocol === "https:" && PRODUCT_HOSTS.has(url.hostname) ? url.href : null;
  } catch {
    return null;
  }
}

// The last part of a product page's address: the product's id on that shop.
function idInUrl(url) {
  try {
    return decodeURIComponent(new URL(url).pathname.split("/").filter(Boolean).pop() || "") || null;
  } catch {
    return null;
  }
}

// The products an inquiry is about. Each is known by its management number where it has one
// (楽天), like the review feed, and by its name otherwise (Mercari); the name is the tooltip.
// A product with a page but neither of the two still gets its link, under the id in the address.
function toProducts(item) {
  const products = (Array.isArray(item.products) ? item.products : [])
    .map((product) => {
      const number = product?.number ? String(product.number) : null;
      const name = product?.name ? String(product.name) : null;
      const url = safeProductUrl(product?.url);

      return { label: number || name || (url ? idInUrl(url) : null), name, url };
    })
    .filter((product) => product.label);
  const total = toNullableNumber(item.productCount);

  // an order with more lines than the server lists still says how many it holds
  return { products, productCount: Math.max(products.length, total ?? 0) };
}

function toItem(item, logoByName) {
  const platform = item.platform === "mercari" ? "mercari" : "rakuten";
  const waitingMinutes = toNullableNumber(item.waitingMinutes);
  // an older server sends no topic: the row then sits in the last lane instead of vanishing
  const topic = TOPIC_SET.has(item.topic) ? item.topic : "other";
  const category = item.category || null;

  return {
    // the same shop name exists on both platforms (3911), the id alone may too
    key: `${platform}:${item.id}`,
    platform,
    shop: item.shopName || "",
    logoUrl: platform === "mercari" ? MERCARI_LOGO : logoByName.get(item.shopName) || null,
    id: String(item.id ?? ""),
    kind: item.kind,
    type: TYPES.has(item.type) ? item.type : "other",
    topic,
    category,
    // the lane already names the topic; only a category it does not name is worth a tag
    tag: topic === "other" && category && category !== CATCH_ALL_CATEGORY ? category : null,
    reference: referenceOf(item),
    ...toProducts(item),
    waitingMinutes,
    bucket: waitBucket(waitingMinutes),
    wait: waitParts(waitingMinutes),
    waitingSinceJST: item.waitingSinceJST || null,
    closedAt: item.closedAt || null,
    closedAtJST: toJSTShort(item.closedAt),
    messageCount: toNullableNumber(item.messageCount),
    hasAttachment: item.hasAttachment === true,
    excerpt: item.excerpt || "",
  };
}

// Longest wait first; an unknown wait sinks to the bottom instead of passing for zero.
function byWait(a, b) {
  return (b.waitingMinutes ?? -1) - (a.waitingMinutes ?? -1) || a.key.localeCompare(b.key);
}

// Most recently closed first.
function byClosed(a, b) {
  return (Date.parse(b.closedAt) || 0) - (Date.parse(a.closedAt) || 0) || a.key.localeCompare(b.key);
}

// One lane per topic, always all four and always in the same place, so each person finds
// theirs without reading. The rows arrive sorted, so the first one waited longest. A row
// whose wait is unknown is listed but sits in none of the three groups.
function toLanes(waiting) {
  return TOPICS.map((topic) => {
    const items = waiting.filter((item) => item.topic === topic);

    return {
      topic,
      count: items.length,
      buckets: Object.fromEntries(
        BUCKETS.map((bucket) => [bucket, items.filter((item) => item.bucket === bucket).length]),
      ),
      items,
    };
  });
}

// The server counts "12 h or more" with the day-long waits inside it; the headline shows the
// three groups apart. Unknown as soon as one of the server's counts is.
function toBuckets(waitingCount, over12hCount, over24hCount) {
  if (isNil(waitingCount) || isNil(over12hCount) || isNil(over24hCount)) return null;

  return {
    normal: Math.max(0, waitingCount - over12hCount),
    warn: Math.max(0, over12hCount - over24hCount),
    critical: over24hCount,
  };
}

// "2026-12-18 13:38 JST" → "13:38": the section says when it was read, the date is in the tooltip.
function toClockTime(stamp) {
  return /\b(\d{2}:\d{2})\b/.exec(stamp || "")?.[1] || null;
}

function sourceProblemsOf(sources) {
  return (Array.isArray(sources) ? sources : [])
    .filter((source) => source && source.status !== "ready")
    .map((source) => {
      const platform = source.platform === "mercari" ? "mercari" : "rakuten";

      return {
        key: `${platform}:${source.shopName}`,
        platform,
        shop: source.shopName || "",
        status: SOURCE_STATUSES.has(source.status) ? source.status : "unknown",
        error: source.lastError || null,
        // a source that failed this time may still have the rows of its last good read on the list
        listed: !isNil(source.waitingCount),
      };
    });
}

/**
 * Every inquiry waiting, for the main view's total: the list's own count, plus what the
 * attention snapshot's shops (`{ platform, name, inquiry }`) say of the shops whose rows the
 * list does not have. A shop the list could not read is missing from the list, but not from
 * that shop's own front page. Null while the list's count is unknown.
 */
export function waitingWithUnread(model, shops) {
  if (!model || isNil(model.waitingCount)) return null;

  return model.sourceProblems
    .filter((source) => !source.listed)
    .reduce((total, source) => {
      const shop = (shops || []).find((entry) => entry.platform === source.platform && entry.name === source.shop);

      return total + (shop && !isNil(shop.inquiry) ? shop.inquiry : 0);
    }, model.waitingCount);
}

export function buildInquiriesModel(data, logos) {
  // a 404 or proxy failure arrives as an error object, an older backend as anything else
  if (!data || typeof data !== "object" || data.error || !Array.isArray(data.items)) {
    return null;
  }
  // Nothing to list and no shop to name: there is nothing to say. A failed read that still
  // names its shops is kept, so the section can show which ones could not be read.
  if (data.ok === false && data.items.length === 0 && !(Array.isArray(data.sources) && data.sources.length)) {
    return null;
  }

  const summary = data.summary || {};
  const logoByName = toLogoMap(logos);
  const items = data.items.filter((item) => item && !isNil(item.id)).map((item) => toItem(item, logoByName));
  const waiting = items.filter((item) => WAITING_KINDS.has(item.kind)).sort(byWait);
  const waitingCount = toNullableNumber(summary.waitingCount);
  const over12hCount = toNullableNumber(summary.over12hCount);
  const over24hCount = toNullableNumber(summary.over24hCount);

  return {
    generatedAtJST: data.generatedAtJST || "",
    updatedTime: toClockTime(data.generatedAtJST),
    intervalMinutes: toNullableNumber(data.intervalMinutes),
    partial: data.partial === true,
    closedWindowHours: toNullableNumber(data.closedWindowHours),
    waitingCount,
    newCount: toNullableNumber(summary.newCount),
    followupCount: toNullableNumber(summary.followupCount),
    over12hCount,
    over24hCount,
    buckets: toBuckets(waitingCount, over12hCount, over24hCount),
    oldestWaitingMinutes: toNullableNumber(summary.oldestWaitingMinutes),
    closedNoReplyCount: toNullableNumber(summary.closedNoReplyCount),
    waiting,
    // Mercari's share of the rows listed, for the line that says how many wait
    mercariCount: waiting.filter((item) => item.platform === "mercari").length,
    lanes: toLanes(waiting),
    closedNoReply: items.filter((item) => item.kind === "closed_no_reply").sort(byClosed),
    sourceProblems: sourceProblemsOf(data.sources),
  };
}
