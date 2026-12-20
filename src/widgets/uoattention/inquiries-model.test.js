import { describe, expect, it } from "vitest";

import { MERCARI_LOGO } from "../uorakutensales/platform-logos.mjs";

import {
  TOPICS,
  buildInquiriesModel,
  toJSTShort,
  waitBucket,
  waitParts,
  waitingWithUnread,
} from "./inquiries-model.mjs";

// Synthetic only: invented numbers and messages, no real customer text.
function inquiry(overrides = {}) {
  return {
    platform: "rakuten",
    shopName: "3911",
    id: "000000-20261217-00000001o",
    kind: "new",
    type: "order",
    category: "送料・商品配送",
    topic: "delivery",
    orderNumber: "000000-20261201-0000000001",
    itemNumber: null,
    itemName: null,
    openedAt: "2026-12-17T08:48:00.000Z",
    waitingSince: "2026-12-17T08:48:00.000Z",
    waitingSinceJST: "12/17 17:48",
    waitingMinutes: 1062,
    closedAt: null,
    messageCount: 1,
    merchantReplyCount: 0,
    hasAttachment: false,
    excerpt: "synthetic question about delivery",
    ...overrides,
  };
}

function payload(overrides = {}) {
  return {
    ok: true,
    partial: false,
    schemaVersion: 1,
    source: "open-inquiries",
    generatedAt: "2026-12-18T02:30:00.000Z",
    generatedAtJST: "2026-12-18 11:30 JST",
    intervalMinutes: 5,
    closedWindowHours: 72,
    summary: {
      waitingCount: 3,
      newCount: 2,
      followupCount: 1,
      over12hCount: 1,
      over24hCount: 0,
      oldestWaitingMinutes: 1062,
      closedNoReplyCount: 1,
    },
    sources: [
      {
        platform: "rakuten",
        shopName: "3911",
        status: "ready",
        updatedAtJST: "2026-12-18 11:28 JST",
        lastError: null,
        waitingCount: 2,
        closedNoReplyCount: 1,
      },
      {
        platform: "rakuten",
        shopName: "kurumu",
        status: "error",
        updatedAtJST: null,
        lastError: "RMS_API_AUTH_FAILED",
        waitingCount: null,
        closedNoReplyCount: null,
      },
      {
        platform: "mercari",
        shopName: "3911",
        status: "ready",
        updatedAtJST: "2026-12-18 11:27 JST",
        lastError: null,
        waitingCount: 1,
        closedNoReplyCount: null,
        inProgressCount: 45,
      },
    ],
    items: [
      // deliberately out of order: the model must sort
      inquiry({ id: "a-short", waitingMinutes: 35 }),
      inquiry({
        id: "c-closed-old",
        kind: "closed_no_reply",
        waitingMinutes: null,
        closedAt: "2026-12-16T01:00:00.000Z",
      }),
      inquiry({ id: "b-long", waitingMinutes: 1062 }),
      inquiry({
        platform: "mercari",
        id: "m-1",
        kind: "followup",
        type: "item",
        category: null,
        topic: "product",
        orderNumber: null,
        itemNumber: "m000000000",
        waitingMinutes: 800,
      }),
      inquiry({
        id: "c-closed-new",
        kind: "closed_no_reply",
        waitingMinutes: null,
        closedAt: "2026-12-18T00:15:00.000Z",
      }),
    ],
    ...overrides,
  };
}

describe("widgets/uoattention/inquiries-model", () => {
  it("returns null for a missing or invalid payload", () => {
    expect(buildInquiriesModel(undefined)).toBeNull();
    expect(buildInquiriesModel(null)).toBeNull();
    expect(buildInquiriesModel("oops")).toBeNull();
    expect(buildInquiriesModel({ ok: true })).toBeNull();
    expect(buildInquiriesModel({ ok: true, items: {} })).toBeNull();
    expect(buildInquiriesModel({ ok: false, items: [] })).toBeNull();
    // what the proxy hands back for a 404 from an older backend
    expect(buildInquiriesModel({ error: { message: "HTTP Error", status: 404 } })).toBeNull();
  });

  it("keeps a failed payload that still carries items", () => {
    expect(buildInquiriesModel(payload({ ok: false })).waiting).toHaveLength(3);
  });

  it("keeps a failed payload that names the shops it could not read", () => {
    const model = buildInquiriesModel({
      ok: false,
      items: [],
      summary: { waitingCount: null },
      sources: [{ platform: "rakuten", shopName: "3911", status: "error", lastError: "RMS_API_UNAVAILABLE" }],
    });

    expect(model.waitingCount).toBeNull();
    expect(model.waiting).toEqual([]);
    expect(model.sourceProblems).toEqual([
      {
        key: "rakuten:3911",
        platform: "rakuten",
        shop: "3911",
        status: "error",
        error: "RMS_API_UNAVAILABLE",
        listed: false,
      },
    ]);
  });

  it("maps the summary and the snapshot time", () => {
    const model = buildInquiriesModel(payload());

    expect(model.generatedAtJST).toBe("2026-12-18 11:30 JST");
    expect(model.closedWindowHours).toBe(72);
    expect(model.waitingCount).toBe(3);
    expect(model.newCount).toBe(2);
    expect(model.followupCount).toBe(1);
    expect(model.over12hCount).toBe(1);
    expect(model.over24hCount).toBe(0);
    expect(model.oldestWaitingMinutes).toBe(1062);
    expect(model.closedNoReplyCount).toBe(1);
    expect(model.partial).toBe(false);
  });

  it("keeps unknown summary counts as null, never 0", () => {
    const model = buildInquiriesModel(
      payload({ summary: { waitingCount: null, over12hCount: undefined, closedNoReplyCount: null } }),
    );

    expect(model.waitingCount).toBeNull();
    expect(model.over12hCount).toBeNull();
    expect(model.over24hCount).toBeNull();
    expect(model.closedNoReplyCount).toBeNull();
  });

  it("sorts the waiting list longest wait first and the closed list newest first", () => {
    const model = buildInquiriesModel(payload());

    expect(model.waiting.map((item) => item.id)).toEqual(["b-long", "m-1", "a-short"]);
    expect(model.closedNoReply.map((item) => item.id)).toEqual(["c-closed-new", "c-closed-old"]);
  });

  it("puts an unknown wait last instead of treating it as zero", () => {
    const model = buildInquiriesModel(
      payload({ items: [inquiry({ id: "x", waitingMinutes: null }), inquiry({ id: "y", waitingMinutes: 0 })] }),
    );

    expect(model.waiting.map((item) => item.id)).toEqual(["y", "x"]);
    expect(model.waiting[1].bucket).toBe("unknown");
    expect(model.waiting[1].wait).toBeNull();
  });

  it("keys items by platform so the same shop and id on both stay apart", () => {
    const model = buildInquiriesModel(
      payload({ items: [inquiry({ id: "same" }), inquiry({ id: "same", platform: "mercari" })] }),
    );

    expect(model.waiting.map((item) => item.key).sort()).toEqual(["mercari:same", "rakuten:same"]);
  });

  it("counts Mercari's share of the waiting rows, never a closed one", () => {
    const model = buildInquiriesModel(
      payload({
        items: [
          inquiry({ id: "r-1" }),
          inquiry({ id: "m-1", platform: "mercari" }),
          inquiry({ id: "m-2", platform: "mercari", kind: "followup" }),
          inquiry({ id: "m-3", platform: "mercari", kind: "closed_no_reply" }),
        ],
      }),
    );

    expect(model.mercariCount).toBe(2);
    expect(buildInquiriesModel(payload({ items: [inquiry({ id: "r-1" })] })).mercariCount).toBe(0);
  });

  it("adds what the snapshot says of the shops the list could not read, and of those alone", () => {
    const sources = [
      { platform: "rakuten", shopName: "3911", status: "ready", lastError: null, waitingCount: 2 },
      // failed this time, but the rows of its last good read are still on the list
      { platform: "rakuten", shopName: "0406", status: "stale", lastError: "HTTP 502", waitingCount: 1 },
      // never read: nothing of it is on the list
      {
        platform: "rakuten",
        shopName: "kurumu",
        status: "error",
        lastError: "RMS_API_AUTH_FAILED",
        waitingCount: null,
      },
      { platform: "mercari", shopName: "3911", status: "not_ready", lastError: null, waitingCount: null },
      { platform: "rakuten", shopName: "hagumi", status: "error", lastError: "boom", waitingCount: null },
    ];
    const model = buildInquiriesModel(payload({ partial: true, sources }));
    const shops = [
      { platform: "rakuten", name: "3911", inquiry: 50 },
      { platform: "rakuten", name: "0406", inquiry: 7 },
      { platform: "rakuten", name: "kurumu", inquiry: 4 },
      { platform: "mercari", name: "3911", inquiry: 5 },
      // unknown on the snapshot too: it adds nothing, and never a guess
      { platform: "rakuten", name: "hagumi", inquiry: null },
    ];

    // the list's 3, kurumu's 4 and Mercari 3911's 5; not 楽天 3911's 50 nor 0406's 7
    expect(waitingWithUnread(model, shops)).toBe(12);
    expect(waitingWithUnread(model, [])).toBe(3);
    // with every source read there is nothing to add
    expect(waitingWithUnread(buildInquiriesModel(payload({ sources: [sources[0]] })), shops)).toBe(3);
  });

  it("has no count of its own to add to while the list's count is unknown", () => {
    const model = buildInquiriesModel(payload({ summary: { ...payload().summary, waitingCount: null } }));

    expect(waitingWithUnread(model, [{ platform: "rakuten", name: "3911", inquiry: 9 }])).toBeNull();
    expect(waitingWithUnread(null, [])).toBeNull();
  });

  it("resolves shop logos like the review feed and gives Mercari its own mark", () => {
    const logos = { shops: [{ shopName: "3911", logoUrl: "https://cabinet.example/3911.jpg" }] };
    const model = buildInquiriesModel(
      payload({ items: [inquiry({ id: "r" }), inquiry({ id: "m", platform: "mercari" })] }),
      logos,
    );
    const byId = Object.fromEntries(model.waiting.map((item) => [item.id, item]));

    expect(byId.r.logoUrl).toBe("https://cabinet.example/3911.jpg");
    expect(byId.m.logoUrl).toBe(MERCARI_LOGO);
    expect(buildInquiriesModel(payload({ items: [inquiry()] })).waiting[0].logoUrl).toBeNull();
  });

  it("names the products an inquiry is about, by management number where there is one", () => {
    const products = (fields) => buildInquiriesModel(payload({ items: [inquiry(fields)] })).waiting[0];

    expect(
      products({
        products: [
          { url: "https://item.rakuten.co.jp/shopname/case-01", number: "case-01", name: "Synthetic case 01" },
          { url: "https://jp.mercari.com/shops/product/abc", number: null, name: "Synthetic film" },
          { url: null, number: null, name: null },
        ],
        productCount: 7,
      }),
    ).toMatchObject({
      products: [
        { label: "case-01", name: "Synthetic case 01", url: "https://item.rakuten.co.jp/shopname/case-01" },
        { label: "Synthetic film", name: "Synthetic film", url: "https://jp.mercari.com/shops/product/abc" },
      ],
      // the order holds more lines than the server listed
      productCount: 7,
    });
    // a Mercari product whose name is missing keeps its link, under the id in its address
    expect(
      products({ products: [{ url: "https://jp.mercari.com/shops/product/abc123", number: null, name: null }] }),
    ).toMatchObject({
      products: [{ label: "abc123", name: null, url: "https://jp.mercari.com/shops/product/abc123" }],
      productCount: 1,
    });
    // an older server sends none: the row then falls back to its order number
    expect(products({})).toMatchObject({ products: [], productCount: 0 });
    expect(products({ products: "nope", productCount: null })).toMatchObject({ products: [], productCount: 0 });
  });

  it("links a product only to a public shop page", () => {
    const url = (value) =>
      buildInquiriesModel(payload({ items: [inquiry({ products: [{ url: value, number: "case-01", name: null }] })] }))
        .waiting[0].products[0].url;

    expect(url("https://item.rakuten.co.jp/shopname/case-01/")).toBe("https://item.rakuten.co.jp/shopname/case-01/");
    for (const unsafe of [
      "javascript:alert(1)",
      "http://item.rakuten.co.jp/shopname/case-01/",
      "https://item.rakuten.co.jp.evil.example/x",
      "https://evil.example/https://item.rakuten.co.jp/",
      "/shopname/case-01/",
      "",
      null,
      42,
    ]) {
      expect(url(unsafe)).toBeNull();
    }
  });

  it("splits the total into three wait groups that never overlap", () => {
    const summary = (counts) => payload({ summary: { ...payload().summary, ...counts } });

    // the server's "12 h or more" holds the day-long waits too
    expect(buildInquiriesModel(summary({ waitingCount: 24, over12hCount: 12, over24hCount: 2 })).buckets).toEqual({
      normal: 12,
      warn: 10,
      critical: 2,
    });
    expect(buildInquiriesModel(summary({ waitingCount: 0, over12hCount: 0, over24hCount: 0 })).buckets).toEqual({
      normal: 0,
      warn: 0,
      critical: 0,
    });
    // one unknown count leaves the split unknown, never a guess
    expect(buildInquiriesModel(summary({ over24hCount: null })).buckets).toBeNull();
    expect(buildInquiriesModel(summary({ waitingCount: undefined })).buckets).toBeNull();
  });

  it("reads the clock time out of the endpoint's own timestamp", () => {
    expect(buildInquiriesModel(payload({ generatedAtJST: "2026-12-18 13:38 JST" })).updatedTime).toBe("13:38");
    expect(buildInquiriesModel(payload({ generatedAtJST: undefined })).updatedTime).toBeNull();
    expect(buildInquiriesModel(payload({ generatedAtJST: "soon" })).updatedTime).toBeNull();
  });

  it("falls back from order number to item number, item name and the inquiry id", () => {
    const refs = [
      inquiry({ id: "1" }),
      inquiry({ id: "2", orderNumber: null, itemNumber: "item-007" }),
      inquiry({ id: "3", orderNumber: null, itemName: "サンプル商品" }),
      inquiry({ id: "4", orderNumber: "" }),
    ].map((item) => buildInquiriesModel(payload({ items: [item] })).waiting[0].reference);

    expect(refs).toEqual([
      { kind: "order", value: "000000-20261201-0000000001", mono: true },
      { kind: "item", value: "item-007", mono: true },
      { kind: "item", value: "サンプル商品", mono: false },
      { kind: "id", value: "4", mono: true },
    ]);
  });

  it("normalises nullable item fields", () => {
    const [item] = buildInquiriesModel(
      payload({ items: [inquiry({ category: null, excerpt: null, type: "mystery" })] }),
    ).waiting;

    expect(item.category).toBeNull();
    expect(item.excerpt).toBe("");
    expect(item.type).toBe("other");
    expect(item).not.toHaveProperty("customerName");
  });

  it("formats the closing time in JST", () => {
    const [latest] = buildInquiriesModel(payload()).closedNoReply;

    expect(latest.closedAtJST).toBe("12/18 09:15");
    expect(toJSTShort(null)).toBeNull();
    expect(toJSTShort("not a date")).toBeNull();
  });

  it("lists every source that is not ready, with its shop, platform and error", () => {
    const model = buildInquiriesModel(
      payload({
        sources: [
          ...payload().sources,
          { platform: "mercari", shopName: "hagumi", status: "stale", lastError: null, waitingCount: 2 },
        ],
      }),
    );

    // a stale source still has the rows of its last good read on the list; kurumu has none
    expect(model.sourceProblems).toEqual([
      {
        key: "rakuten:kurumu",
        platform: "rakuten",
        shop: "kurumu",
        status: "error",
        error: "RMS_API_AUTH_FAILED",
        listed: false,
      },
      { key: "mercari:hagumi", platform: "mercari", shop: "hagumi", status: "stale", error: null, listed: true },
    ]);
    expect(buildInquiriesModel(payload({ sources: undefined })).sourceProblems).toEqual([]);
  });

  it("buckets a wait at 12 and 24 hours", () => {
    expect(waitBucket(null)).toBe("unknown");
    expect(waitBucket(0)).toBe("normal");
    expect(waitBucket(719)).toBe("normal");
    expect(waitBucket(720)).toBe("warn");
    expect(waitBucket(1439)).toBe("warn");
    expect(waitBucket(1440)).toBe("critical");
  });

  it("expresses a wait in its largest whole unit", () => {
    expect(waitParts(null)).toBeNull();
    expect(waitParts(0)).toEqual({ unit: "minutes", value: 0 });
    expect(waitParts(59)).toEqual({ unit: "minutes", value: 59 });
    expect(waitParts(60)).toEqual({ unit: "hours", value: 1 });
    expect(waitParts(1062)).toEqual({ unit: "hours", value: 17 });
    // a day and a bit still reads in hours: "26時間" says more than "1日"
    expect(waitParts(1440)).toEqual({ unit: "hours", value: 24 });
    expect(waitParts(2879)).toEqual({ unit: "hours", value: 47 });
    expect(waitParts(2880)).toEqual({ unit: "days", value: 2 });
    expect(waitParts(4400)).toEqual({ unit: "days", value: 3 });
  });

  it("puts the waiting rows in four lanes, always all four and in the same order", () => {
    const model = buildInquiriesModel(
      payload({
        items: [
          inquiry({ id: "d-short", waitingMinutes: 40 }),
          inquiry({ id: "r-1", topic: "returns", waitingMinutes: 1500 }),
          inquiry({ id: "d-long", waitingMinutes: 800 }),
          inquiry({ id: "closed", kind: "closed_no_reply", closedAt: "2026-12-18T00:15:00.000Z" }),
        ],
      }),
    );

    expect(model.lanes.map((lane) => lane.topic)).toEqual(TOPICS);
    expect(model.lanes.map((lane) => lane.count)).toEqual([2, 1, 0, 0]);
    // longest wait first inside a lane, and the lane says how its waits split
    expect(model.lanes[0].items.map((item) => item.id)).toEqual(["d-long", "d-short"]);
    expect(model.lanes[0].buckets).toEqual({ normal: 1, warn: 1, critical: 0 });
    expect(model.lanes[1].buckets).toEqual({ normal: 0, warn: 0, critical: 1 });
    expect(model.lanes[2]).toEqual({
      topic: "product",
      count: 0,
      buckets: { normal: 0, warn: 0, critical: 0 },
      items: [],
    });
    // a thread closed without a reply is not waiting: it sits in no lane
    expect(model.lanes.flatMap((lane) => lane.items).map((item) => item.id)).not.toContain("closed");
  });

  it("lists a row whose wait is unknown without putting it in a wait group", () => {
    const model = buildInquiriesModel(payload({ items: [inquiry({ id: "no-wait", waitingMinutes: null })] }));

    expect(model.lanes[0].count).toBe(1);
    expect(model.lanes[0].buckets).toEqual({ normal: 0, warn: 0, critical: 0 });
  });

  it("keeps a row whose topic it does not know, in the last lane", () => {
    const model = buildInquiriesModel(
      payload({
        items: [inquiry({ id: "old-server", topic: undefined }), inquiry({ id: "new-topic", topic: "billing" })],
      }),
    );

    expect(model.lanes[3].items.map((item) => item.id).sort()).toEqual(["new-topic", "old-server"]);
    expect(model.lanes.slice(0, 3).every((lane) => lane.count === 0)).toBe(true);
  });

  it("tags a row only with a category its lane does not already name", () => {
    const tagOf = (overrides) => buildInquiriesModel(payload({ items: [inquiry(overrides)] })).waiting[0].tag;

    expect(tagOf({ topic: "delivery", category: "送料・商品配送" })).toBeNull();
    expect(tagOf({ topic: "other", category: "店舗サービス" })).toBe("店舗サービス");
    expect(tagOf({ topic: "other", category: "その他" })).toBeNull();
    expect(tagOf({ topic: "other", category: null })).toBeNull();
  });

  it("passes on how often the server rebuilds the list", () => {
    expect(buildInquiriesModel(payload()).intervalMinutes).toBe(5);
    expect(buildInquiriesModel(payload({ intervalMinutes: undefined })).intervalMinutes).toBeNull();
  });
});
