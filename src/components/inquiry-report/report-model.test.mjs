import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildReportModel,
  dayLabel,
  isDay,
  latestReportDay,
  reportState,
  resolveReportLang,
  shiftDay,
  splitQuote,
} from "./report-model.mjs";

// Synthetic only: invented shops, numbers and wording, never real customer text (public repo).
function ref(id, overrides = {}) {
  return {
    id,
    platform: "rakuten",
    shop: "本店",
    topic: "delivery",
    orderNumber: `order-${id}`,
    products: [{ number: "case-a12", name: "サンプルケース", url: "https://item.rakuten.co.jp/example/case-a12/" }],
    ...overrides,
  };
}

function report(overrides = {}) {
  return {
    ok: true,
    day: "2026-12-17",
    generatedAtJST: "12/18 07:18",
    threadCount: 10,
    readByAi: 9,
    sources: [
      { platform: "rakuten", shopName: "本店", status: "ready" },
      { platform: "rakuten", shopName: "2号店", status: "error" },
      { platform: "mercari", shopName: "本店", status: "error" },
    ],
    now: {
      threads: [
        {
          ...ref("t1"),
          reasons: ["unanswered"],
          waitingHours: 21,
          mood: "calm",
          action: { ja: "発送日をご案内", zh: "告知发货日" },
        },
        {
          ...ref("t2"),
          reasons: ["unanswered"],
          waitingHours: 0,
          mood: "angry",
          action: { ja: "経緯をご説明", zh: "说明经过" },
        },
        {
          ...ref("t3", { platform: "mercari", products: [] }),
          reasons: ["owed", "unknown"],
          waitingHours: null,
          action: null,
        },
      ],
      promisesDue: [{ ...ref("p1"), due: "2026-12-17", ja: "本日発送", zh: "今天发货" }],
    },
    promisesLater: [
      { ...ref("p2"), due: "2026-12-24", ja: "来週入荷", zh: "下周到货" },
      { ...ref("p3"), due: "2026-12-31", ja: "年内に返金", zh: "年内退款" },
    ],
    cs: {
      replyIssues: [
        { ...ref("r1"), kind: "off_topic", certainty: "sure", quote: "引用", ja: "提案A", zh: "建议A" },
        { ...ref("r2"), kind: "off_topic", certainty: "maybe", quote: "", ja: "提案B", zh: "建议B" },
        { ...ref("r3"), kind: "tone", certainty: "sure", quote: "", ja: "提案C", zh: "建议C" },
        { ...ref("r4"), kind: "not_a_kind", ja: "?", zh: "?" },
      ],
      slowReplies: [
        { ...ref("s1"), hours: 30, askedAt: "12/15 09:00", repliedAt: "12/16 15:00" },
        { ...ref("s2"), hours: 52, askedAt: "12/15 08:00", repliedAt: "12/17 12:00" },
      ],
      typos: [{ wrong: "こととになり", right: "ことになり", count: 3, threads: ["a", "b", "c"] }],
      nameMismatch: [],
      wrongShop: [],
    },
    boss: {
      summary: {
        headline: { ja: "見出し", zh: "标题" },
        points: [
          { ja: "点1", zh: "要点1" },
          { ja: "", zh: "" },
        ],
      },
      signalCounts: { stock_delay: 8, cancellation: 4, sales_opportunity: 1, defect: 0, mystery: 9 },
      products: [
        { product: "case-a12", threads: 2, kinds: { stock_delay: 2 }, notes: [{ ja: "入荷待ち", zh: "等待到货" }] },
      ],
      productIssues: [{ ...ref("q1"), kind: "defect", ja: "傷あり", zh: "有划痕" }],
      delaysByProduct: [{ product: "case-a12", count: 2 }],
      cancellations: [],
      complaintRisk: [{ ...ref("c1"), kind: "complaint_risk", ja: "強いご不満", zh: "强烈不满" }],
      opportunities: [],
    },
    ...overrides,
  };
}

describe("inquiry report model", () => {
  it("reads days strictly and steps across month ends", () => {
    assert.equal(isDay("2026-12-17"), true);
    assert.equal(isDay("2026-02-30"), false);
    assert.equal(isDay("../etc"), false);
    assert.equal(shiftDay("2026-12-01", -1), "2026-11-30");
    assert.equal(shiftDay("2026-12-31", 1), "2027-01-01");
    // 00:30 JST on 12/18 is still 12/17 in UTC; the newest report is for 12/17
    assert.equal(latestReportDay(new Date("2026-12-17T15:30:00Z")), "2026-12-17");
    assert.equal(dayLabel("2026-12-17", "ja"), "12/17（木）");
    assert.equal(dayLabel("2026-12-17", "zh"), "12/17（周四）");
  });

  it("opens in the language asked for, then the last choice, then the board's", () => {
    assert.equal(resolveReportLang({ query: { lang: "zh" }, boardLanguage: "ja" }), "zh");
    assert.equal(resolveReportLang({ cookie: "a=1; inquiry_report_lang=zh", boardLanguage: "ja" }), "zh");
    assert.equal(resolveReportLang({ boardLanguage: "zh-Hans" }), "zh");
    assert.equal(resolveReportLang({ boardLanguage: "en" }), "ja");
  });

  it("tells a missing report from a failure", () => {
    assert.equal(reportState(undefined, undefined), "loading");
    assert.equal(reportState(report()), "ok");
    const notFound = {
      error: { message: "HTTP Error", data: '{"ok":false,"error":{"code":"INQUIRY_AUDIT_NOT_FOUND"}}' },
    };
    assert.equal(reportState(notFound, notFound.error), "missing");
    assert.equal(reportState({ error: { message: "HTTP Error", data: "boom" } }), "error");
  });

  it("counts the five headline figures the way the report does", () => {
    const model = buildReportModel(report(), "ja");
    assert.deepEqual(
      model.kpis.map((kpi) => [kpi.key, kpi.value, kpi.sub]),
      [
        ["owed", 3, "未返信 2・要フォロー 1"],
        ["due", 1, "今後の期限 2"],
        ["issues", 3, "回答漏れ 2・表現 1"],
        ["slow", 2, "最長 52 時間"],
        ["target", 0, "問題なし"],
      ],
    );
    assert.deepEqual(model.sections, { s1: 3, s2: 3, s3: 3 });
    assert.equal(model.aiMissing, 1);
    assert.deepEqual(model.unread, ["2号店", "本店（メルカリ）"]);
    assert.equal(model.headline, "見出し");
    assert.equal(model.business, "", "a report written before the business sentence has none");
    const withBusiness = report();
    withBusiness.boss.summary.business = { ja: "欠品が最多です", zh: "缺货最多" };
    assert.equal(buildReportModel(withBusiness, "zh").business, "缺货最多");
    assert.deepEqual(model.points, ["点1"]);
  });

  it("labels each follow-up in the chosen language and drops reasons it does not know", () => {
    const model = buildReportModel(report(), "zh");
    const [first, second, third] = model.now;
    assert.equal(first.waited, "已等待 21 小时");
    assert.equal(second.waited, "不到 1 小时");
    assert.equal(second.angry, true);
    assert.deepEqual(
      third.reasons.map((reason) => reason.label),
      ["待跟进"],
    );
    assert.equal(third.shop, "本店・煤炉");
    assert.equal(third.product, null);
    assert.equal(third.order, "order-t3");
    assert.equal(first.text, "告知发货日");
    assert.equal(first.product.url, "https://item.rakuten.co.jp/example/case-a12/");
  });

  it("only keeps product links to the marketplaces' own pages", () => {
    const bad = report();
    bad.now.threads[0].products = [{ number: "x1", url: "javascript:alert(1)" }];
    const model = buildReportModel(bad, "ja");
    assert.deepEqual(model.now[0].product, { label: "x1", url: null });
  });

  it("marks an unanswered thread as handled only when its shop was read and the thread is gone", () => {
    const sources = [{ platform: "rakuten", shopName: "本店", status: "ready" }];
    const open = { ok: true, partial: true, sources, items: [{ id: "t2" }] };
    const model = buildReportModel(report(), "ja", open);
    assert.deepEqual(
      model.now.map((item) => item.handled),
      [true, false, false],
    );
    assert.equal(model.handledCount, 1);
    // the shop could not be read this time: its threads may still be waiting
    const unread = { ...open, sources: [{ platform: "rakuten", shopName: "本店", status: "error" }] };
    assert.equal(buildReportModel(report(), "ja", unread).handledCount, 0);
    assert.equal(buildReportModel(report(), "ja", null).handledCount, 0);
  });

  it("sorts the business signals by count and leaves out unknown kinds and zeros", () => {
    const model = buildReportModel(report(), "ja");
    assert.deepEqual(
      model.signals.map((signal) => [signal.label, signal.count, signal.share]),
      [
        ["欠品・発送遅延", 8, 100],
        ["注文キャンセル", 4, 50],
        ["商機", 1, 13],
      ],
    );
    assert.equal(model.products[0].kinds, "欠品・発送遅延 2");
    assert.equal(model.productIssues[0].kindLabel, "品質不良");
    assert.equal(model.issues.length, 3);
    assert.equal(model.issues[1].certainty, "要確認");
  });

  it("puts each conversation, masked as the AI read it, beside its findings", () => {
    const threads = {
      ok: true,
      day: "2026-12-17",
      threads: {
        t1: {
          platform: "rakuten",
          shop: "本店",
          messages: [
            {
              from: "customer",
              at: "12/17 10:00",
              onDay: true,
              attachments: 1,
              text: "〇〇です。\r\n\n\n\nいつ届きますか",
            },
            { from: "merchant?", at: "12/17 11:00", onDay: true, attachments: 0, text: "確認します" },
            { from: "shop", at: "12/17 12:00", text: null },
          ],
        },
        a: { platform: "mercari", shop: "本店", messages: [] },
        b: {
          platform: "rakuten",
          shop: "2号店",
          messages: [{ from: "shop", at: "", text: "x" }],
        },
      },
    };
    const model = buildReportModel(report(), "zh", null, threads);
    const talk = model.now[0].talk;
    // what is not a message is left out; runs of empty lines fold into one
    assert.deepEqual(talk.messages, [
      { from: "customer", at: "12/17 10:00", onDay: true, attachments: 1, text: "〇〇です。\n\nいつ届きますか" },
      { from: "customer", at: "12/17 11:00", onDay: true, attachments: 0, text: "確認します" },
    ]);
    // a thread the report names but the conversations do not: nothing to show
    assert.equal(model.now[1].talk, null);
    // a typo lists the conversations it was found in, with the shop each one knows
    assert.deepEqual(
      model.typos[0].threads.map((item) => [item.id, item.shop, item.platform, item.talk?.messages.length ?? 0]),
      [
        ["a", "本店・煤炉", "mercari", 0],
        ["b", "2号店", "rakuten", 1],
        ["c", "", "rakuten", 0],
      ],
    );
    // the conversations of another day are not this report's
    assert.equal(buildReportModel(report(), "zh", null, { ...threads, day: "2026-12-16" }).now[0].talk, null);
    // the shop filter knows each shop's platform, for its logo
    assert.deepEqual(model.shops.at(-1), { shop: "本店・煤炉", count: 1, platform: "mercari", shopName: "本店" });
  });

  it("finds the excerpt a suggestion quotes in the reply, after the same folding the AI read", () => {
    assert.deepEqual(splitQuote("前文。ご確認ください。後文", "ご確認ください"), [
      { text: "前文。", mark: false },
      { text: "ご確認ください", mark: true },
      { text: "。後文", mark: false },
    ]);
    assert.deepEqual(splitQuote("ABC123です", "ＡＢＣ１２３…"), [
      { text: "ABC123", mark: true },
      { text: "です", mark: false },
    ]);
    assert.deepEqual(splitQuote("本文", "見当たらない"), [{ text: "本文", mark: false }]);
    assert.deepEqual(splitQuote("本文", "本"), [{ text: "本文", mark: false }], "one character marks nothing");
  });

  it("returns nothing for an answer that is not a report", () => {
    assert.equal(buildReportModel(undefined), null);
    assert.equal(buildReportModel({ ok: false }), null);
    assert.equal(buildReportModel({ ok: true, day: "soon" }), null);
  });
});
