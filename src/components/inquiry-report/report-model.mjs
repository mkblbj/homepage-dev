// The daily customer-inquiry report (お問い合わせ日報) that EC Manager writes each morning from the
// previous day's conversations, shaped for the dashboard: the summary card on the 問い合わせ tab
// and the reading page /inquiry-report. The labels are EC Manager's own (audit-report.js), word
// for word, and are worded for the staff who read them: suggestions, never faults.
import { safeProductUrl } from "../../widgets/uoattention/inquiries-model.mjs";

export const REPORT_LANGS = ["ja", "zh"];
export const REPORT_LANG_COOKIE = "inquiry_report_lang";

const ISSUE = {
  off_topic: { ja: "ご質問への回答漏れ", zh: "提问尚未完整回应", short: { ja: "回答漏れ", zh: "回应不完整" } },
  wrong_template: { ja: "定型文と内容の不一致", zh: "模板与咨询内容不符", short: { ja: "定型文", zh: "模板不符" } },
  wrong_info: { ja: "案内内容の要確認", zh: "信息需核实", short: { ja: "案内内容", zh: "信息核实" } },
  tone: { ja: "表現の見直し", zh: "措辞可再斟酌", short: { ja: "表現", zh: "措辞" } },
  typo: { ja: "文字の確認", zh: "文字校对", short: { ja: "文字", zh: "文字" } },
  closed_too_early: { ja: "完了前の確認", zh: "结案前需确认", short: { ja: "完了前", zh: "结案前" } },
};

const SIGNAL = {
  stock_delay: { ja: "欠品・発送遅延", zh: "缺货・发货延迟" },
  defect: { ja: "品質不良", zh: "质量问题" },
  wrong_item: { ja: "誤発送", zh: "错发" },
  fit_mismatch: { ja: "機種不適合", zh: "机型不符" },
  page_info: { ja: "商品ページの記載", zh: "商品页面信息" },
  cancellation: { ja: "注文キャンセル", zh: "订单取消" },
  complaint_risk: { ja: "苦情・低評価のリスク", zh: "投诉・差评风险" },
  sales_opportunity: { ja: "商機", zh: "商机" },
};

const REASON = {
  unanswered: { ja: "未返信", zh: "未回复" },
  owed: { ja: "要フォロー", zh: "待跟进" },
  closedTooEarly: { ja: "完了前の確認", zh: "结案前需确认" },
  closedWithoutReply: { ja: "未返信のまま完了", zh: "未回复即结案" },
};

const TARGET = {
  name: { ja: "宛名の不一致", zh: "称呼与客户名不一致" },
  shop: { ja: "他店舗の記載", zh: "含其他店铺信息" },
};

const WEEKDAY = {
  ja: ["日", "月", "火", "水", "木", "金", "土"],
  zh: ["周日", "周一", "周二", "周三", "周四", "周五", "周六"],
};

export const UI = {
  ja: {
    title: "お問い合わせ日報",
    open: "日報を開く",
    openTab: "問い合わせを開く",
    threads: (n) => `${n}件の会話`,
    created: (time) => `${time} 作成`,
    aiMissing: (n) => `${n}件は AI 未確認`,
    unread: "取得できなかった店舗",
    kOwed: "本日のフォロー",
    kDue: "本日期限の約束",
    kIssues: "改善できる返信",
    kSlow: "返信まで24時間以上",
    kTarget: "宛名・店舗名の確認",
    owedSub: (unanswered, rest) => `未返信 ${unanswered}・要フォロー ${rest}`,
    laterSub: (n) => `今後の期限 ${n}`,
    longest: (h) => `最長 ${h} 時間`,
    none: "なし",
    targetOk: "問題なし",
    targetCheck: "要確認",
    points: "要点",
    s1: "1. 本日のフォロー事項",
    s2: "2. 返信の改善提案",
    s3: "3. 経営上の留意事項",
    s3short: "経営上の留意事項",
    threadsN: (n) => `${n}件`,
    items: (n) => `${n} 項目`,
    due: "本日期限の約束",
    dueHint: "履行状況をご確認ください",
    issues: "改善できる返信",
    slow: "返信まで24時間以上",
    typos: "定型文の文字確認",
    target: "宛名・店舗名の確認",
    counts: "事項別件数",
    products: "複数回挙がった商品",
    productIssues: "商品・倉庫の問題（誤発送・品質・機種・ページ）",
    delays: "欠品・遅延の多い商品",
    cancel: "注文キャンセル",
    risk: "苦情・低評価のリスク",
    chance: "商機",
    later: "今後期限を迎える約束",
    allShops: "全店",
    allKinds: "すべて",
    hideHandled: (n) => `対応済みを隠す（${n}件）`,
    handled: "対応済み",
    more: (n) => `さらに ${n} 件を表示`,
    noneFound: "該当なし",
    sure: "確定",
    maybe: "要確認",
    quote: "該当箇所",
    waited: (h) => (h < 1 ? "1時間未満" : `${h}時間経過`),
    angry: "ご不満が強い",
    item: "商品",
    order: "注文",
    mercari: "メルカリ",
    inquiry: "問い合わせ",
    shop: "店舗",
    asked: "受付",
    replied: "返信",
    elapsed: "経過",
    hours: (h) => `${h} 時間`,
    product: "商品",
    count: "件数",
    breakdown: "内訳",
    content: "内容",
    back: "ダッシュボード",
    prevDay: "前の日",
    nextDay: "次の日",
    pickDay: "日付を選ぶ",
    toc: "目次",
    lang: "言語",
    noReport: (day) => `${day} の日報はまだありません。毎朝 7 時に前日分が作成されます。`,
    loading: "読み込み中…",
    loadError: "日報を読み込めませんでした。しばらくしてから再度お試しください。",
    original: (n) => `原文を見る（${n}件）`,
    customer: "お客様",
    shopSide: "店舗",
    onDay: "当日",
    attachments: (n) => `添付 ${n}`,
    earlier: (n) => `それ以前のやり取り ${n} 件を表示`,
    fullText: "全文を表示",
    masked: "お名前・連絡先・住所は伏せて表示しています",
    span: (asked, replied) => `受付 ${asked} → ${replied ? `返信 ${replied}` : "未返信"}`,
    typoWhere: (n) => `該当する会話 ${n} 件`,
  },
  zh: {
    title: "客户咨询日报",
    open: "打开日报",
    openTab: "打开咨询页",
    threads: (n) => `${n} 条会话`,
    created: (time) => `${time} 生成`,
    aiMissing: (n) => `${n} 条未经 AI 阅读`,
    unread: "未能读取的店铺",
    kOwed: "今日跟进",
    kDue: "今日到期承诺",
    kIssues: "可优化的回复",
    kSlow: "回复间隔超 24 小时",
    kTarget: "称呼・店铺核对",
    owedSub: (unanswered, rest) => `未回复 ${unanswered}・待跟进 ${rest}`,
    laterSub: (n) => `之后到期 ${n}`,
    longest: (h) => `最长 ${h} 小时`,
    none: "无",
    targetOk: "无问题",
    targetCheck: "需核对",
    points: "要点",
    s1: "一、今日跟进事项",
    s2: "二、回复优化建议",
    s3: "三、经营关注事项",
    s3short: "经营关注事项",
    threadsN: (n) => `${n} 条`,
    items: (n) => `${n} 项`,
    due: "今日到期承诺",
    dueHint: "请确认履行情况",
    issues: "可优化的回复",
    slow: "回复间隔超 24 小时",
    typos: "模板文字校对",
    target: "称呼・店铺核对",
    counts: "各类事项件数",
    products: "多次提到的商品",
    productIssues: "商品・仓储问题（错发・质量・机型・页面）",
    delays: "缺货・延迟较多的商品",
    cancel: "订单取消",
    risk: "投诉・差评风险",
    chance: "商机",
    later: "之后到期的承诺",
    allShops: "全部店铺",
    allKinds: "全部",
    hideHandled: (n) => `隐藏已处理（${n} 条）`,
    handled: "已处理",
    more: (n) => `再显示 ${n} 条`,
    noneFound: "无",
    sure: "确定",
    maybe: "待核实",
    quote: "相关语句",
    waited: (h) => (h < 1 ? "不到 1 小时" : `已等待 ${h} 小时`),
    angry: "客户较为不满",
    item: "商品",
    order: "订单",
    mercari: "煤炉",
    inquiry: "咨询",
    shop: "店铺",
    asked: "咨询时间",
    replied: "回复时间",
    elapsed: "间隔",
    hours: (h) => `${h} 小时`,
    product: "商品",
    count: "条数",
    breakdown: "构成",
    content: "内容",
    back: "返回看板",
    prevDay: "前一天",
    nextDay: "后一天",
    pickDay: "选择日期",
    toc: "目录",
    lang: "语言",
    noReport: (day) => `${day} 暂无日报。每天早上 7 点生成前一天的日报。`,
    loading: "加载中…",
    loadError: "日报读取失败，请稍后再试。",
    original: (n) => `查看原文（${n} 条）`,
    customer: "客户",
    shopSide: "店铺",
    onDay: "当日",
    attachments: (n) => `附件 ${n}`,
    earlier: (n) => `显示更早的 ${n} 条`,
    fullText: "展开全文",
    masked: "客户姓名、联系方式和地址已隐去",
    span: (asked, replied) => `咨询 ${asked} → ${replied ? `回复 ${replied}` : "尚未回复"}`,
    typoWhere: (n) => `涉及会话 ${n} 条`,
  },
};

export function normalizeLang(value) {
  const lang = String(value ?? "")
    .trim()
    .toLowerCase();
  if (lang === "zh" || lang.startsWith("zh-")) return "zh";
  if (lang === "ja" || lang.startsWith("ja-")) return "ja";
  return null;
}

function readCookie(cookieHeader, name) {
  for (const part of String(cookieHeader ?? "").split(";")) {
    const [key, ...rest] = part.split("=");
    if (key?.trim() === name) return decodeURIComponent(rest.join("=").trim());
  }
  return null;
}

// ?lang= first, then the reader's last choice, then the dashboard's own language, then Japanese.
export function resolveReportLang({ query, cookie, boardLanguage } = {}) {
  const asked = Array.isArray(query?.lang) ? query.lang[0] : query?.lang;
  return (
    normalizeLang(asked) ||
    normalizeLang(readCookie(cookie, REPORT_LANG_COOKIE)) ||
    normalizeLang(boardLanguage) ||
    "ja"
  );
}

export function reportLangCookie(lang) {
  return `${REPORT_LANG_COOKIE}=${encodeURIComponent(lang)}; path=/; max-age=31536000; samesite=lax`;
}

export function isDay(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function shiftDay(day, days) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// The newest day a report can exist for: yesterday in Japan.
export function latestReportDay(now = new Date()) {
  const jst = new Date(now.getTime() + 9 * 3600 * 1000);
  return shiftDay(jst.toISOString().slice(0, 10), -1);
}

export function dayLabel(day, lang = "ja") {
  if (!isDay(day)) return "";
  const date = new Date(`${day}T00:00:00Z`);
  const L = lang === "zh" ? "zh" : "ja";
  return `${date.getUTCMonth() + 1}/${date.getUTCDate()}（${WEEKDAY[L][date.getUTCDay()]}）`;
}

// What the proxy answered: a report, no report for that day yet, or a failure.
export function reportState(data, error) {
  if (data?.ok === true && isDay(data.day)) return "ok";
  const problem = data?.error ?? error;
  if (!problem && data === undefined) return "loading";
  const detail = JSON.stringify(problem ?? data ?? "");
  if (/INQUIRY_AUDIT_NOT_(FOUND|READY)/.test(detail)) return "missing";
  return "error";
}

const arr = (value) => (Array.isArray(value) ? value : []);
const num = (value) => (typeof value === "number" && Number.isFinite(value) ? value : null);
const text = (value, L) => {
  if (!value || typeof value !== "object") return "";
  return String(value[L] || value[L === "zh" ? "ja" : "zh"] || "");
};
const mmdd = (day) => (isDay(day) ? `${Number(day.slice(5, 7))}/${Number(day.slice(8, 10))}` : "");

function shopLabel(row, L) {
  const shop = String(row?.shop ?? "");
  return row?.platform === "mercari" ? `${shop}・${UI[L].mercari}` : shop;
}

// One conversation as it was written: the messages, masked as the AI read them.
function threadIndex(threads) {
  const entries = threads?.ok === true && threads.threads && typeof threads.threads === "object" ? threads.threads : {};
  return new Map(Object.entries(entries));
}

function talkOf(entry) {
  if (!entry || typeof entry !== "object") return null;
  const messages = arr(entry.messages)
    .filter((message) => message && typeof message.text === "string")
    .map((message) => ({
      from: message.from === "shop" ? "shop" : "customer",
      at: String(message.at ?? ""),
      onDay: message.onDay === true,
      attachments: num(message.attachments) ?? 0,
      // 楽天 templates carry runs of empty lines: one empty line is enough to read
      text: message.text
        .replace(/\r\n?/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim(),
    }));
  return messages.length ? { messages } : null;
}

// A reply's text cut around the excerpt a suggestion quotes, so the page can mark it. The AI
// read the same masked text, so the excerpt is found as it is (or after the same NFKC folding).
export function splitQuote(value, quote) {
  const source = String(value ?? "");
  // an excerpt cut short ends in "…", which NFKC would turn into "..."
  const needle = String(quote ?? "")
    .trim()
    .replace(/(…|\.\.\.)$/, "")
    .normalize("NFKC");
  const at = needle.length >= 2 ? source.indexOf(needle) : -1;
  if (at < 0) return [{ text: source, mark: false }];
  return [
    { text: source.slice(0, at), mark: false },
    { text: needle, mark: true },
    { text: source.slice(at + needle.length), mark: false },
  ].filter((part) => part.text);
}

function refOf(row, L) {
  const products = arr(row?.products)
    .map((product) => {
      const url = safeProductUrl(product?.url);
      const label = String(product?.number || product?.name || "");
      return { label, url };
    })
    .filter((product) => product.label);
  return {
    id: String(row?.id ?? ""),
    platform: row?.platform === "mercari" ? "mercari" : "rakuten",
    shopName: String(row?.shop ?? ""),
    shop: shopLabel(row, L),
    product: products[0] ?? null,
    order: row?.orderNumber ? String(row.orderNumber) : null,
  };
}

// The inquiries still waiting on the live list, and the shops it could read. A thread counts as
// answered since the report only when its own shop was read and the thread is gone from the list:
// a shop that could not be read says nothing either way.
function openIndex(open) {
  if (!open || open.ok !== true || !Array.isArray(open.items) || !Array.isArray(open.sources)) return null;
  return {
    ids: new Set(open.items.map((item) => String(item?.id ?? ""))),
    read: new Set(
      open.sources
        .filter((source) => source?.status === "ready")
        .map((source) => `${source.platform}:${source.shopName}`),
    ),
  };
}

function countsBy(rows, key) {
  const counts = new Map();
  for (const row of rows) counts.set(row[key], (counts.get(row[key]) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

export function buildReportModel(report, lang = "ja", open = null, threads = null) {
  if (!report || report.ok !== true || !isDay(report.day)) return null;
  const L = lang === "zh" ? "zh" : "ja";
  const ui = UI[L];
  const live = openIndex(open);
  // the conversations are only those of this report's day
  const talks = threadIndex(threads?.day === report.day ? threads : null);
  const refOfRow = (row) => {
    const ref = refOf(row, L);
    return { ...ref, talk: talkOf(talks.get(ref.id)) };
  };

  const now = arr(report.now?.threads).map((row) => {
    const reasons = arr(row?.reasons).filter((reason) => REASON[reason]);
    const unanswered = reasons.includes("unanswered");
    const item = refOfRow(row);
    return {
      ...item,
      reasons: reasons.map((reason) => ({ key: reason, label: REASON[reason][L] })),
      angry: row?.mood === "angry",
      waited: unanswered && num(row?.waitingHours) !== null ? ui.waited(row.waitingHours) : null,
      text: text(row?.action, L),
      handled: Boolean(
        live && unanswered && item.id && live.read.has(`${row?.platform}:${row?.shop}`) && !live.ids.has(item.id),
      ),
    };
  });
  const promise = (row) => ({ ...refOfRow(row), due: mmdd(row?.due), text: text(row, L) });
  const finding = (row) => ({ ...refOfRow(row), text: text(row, L) });
  const promisesDue = arr(report.now?.promisesDue).map(promise);
  const later = arr(report.promisesLater).map(promise);

  const issues = arr(report.cs?.replyIssues)
    .filter((row) => ISSUE[row?.kind])
    .map((row) => ({
      ...finding(row),
      kind: row.kind,
      kindLabel: ISSUE[row.kind][L],
      certainty: row.certainty === "maybe" ? ui.maybe : ui.sure,
      quote: row.quote ? String(row.quote) : "",
    }));
  const issueKinds = countsBy(issues, "kind").map(([kind, count]) => ({
    kind,
    label: ISSUE[kind][L],
    short: ISSUE[kind].short[L],
    count,
  }));
  const slow = arr(report.cs?.slowReplies).map((row) => ({
    ...refOfRow(row),
    hours: num(row?.hours),
    askedAt: String(row?.askedAt ?? ""),
    repliedAt: String(row?.repliedAt ?? ""),
  }));
  const longest = slow.reduce((max, row) => Math.max(max, row.hours ?? 0), 0);
  // a template typo is found in several conversations: each one, with its shop where it is known
  const known = new Map();
  for (const row of [...arr(report.now?.threads), ...arr(report.cs?.replyIssues), ...arr(report.cs?.slowReplies)]) {
    if (row?.id && !known.has(String(row.id))) known.set(String(row.id), row);
  }
  const typos = arr(report.cs?.typos).map((row) => ({
    wrong: String(row?.wrong ?? ""),
    right: String(row?.right ?? ""),
    count: num(row?.count) ?? 0,
    threads: [...new Set(arr(row?.threads).map(String))].map((id) => {
      const entry = talks.get(id);
      return refOfRow(known.get(id) ?? { id, platform: entry?.platform, shop: entry?.shop });
    }),
  }));
  const targets = [
    ...arr(report.cs?.nameMismatch).map((row) => ({
      ...refOfRow(row),
      label: TARGET.name[L],
      at: String(row?.at ?? ""),
    })),
    ...arr(report.cs?.wrongShop).map((row) => ({
      ...refOfRow(row),
      label: TARGET.shop[L],
      at: String(row?.at ?? ""),
      names: Array.isArray(row?.names) ? row.names.join("・") : String(row?.names ?? ""),
    })),
  ];

  const boss = report.boss ?? {};
  const counted = Object.entries(boss.signalCounts ?? {})
    .filter(([kind, count]) => SIGNAL[kind] && num(count) > 0)
    .sort((a, b) => b[1] - a[1]);
  const top = counted[0]?.[1] ?? 0;
  const signals = counted.map(([kind, count]) => ({
    kind,
    label: SIGNAL[kind][L],
    count,
    share: top ? Math.max(2, Math.round((count / top) * 100)) : 0,
  }));
  const products = arr(boss.products).map((row) => ({
    product: String(row?.product ?? ""),
    threads: num(row?.threads) ?? 0,
    kinds: Object.entries(row?.kinds ?? {})
      .filter(([kind]) => SIGNAL[kind])
      .map(([kind, count]) => `${SIGNAL[kind][L]} ${count}`)
      .join("・"),
    notes: arr(row?.notes)
      .map((note) => text(note, L))
      .filter(Boolean),
  }));
  const signalFinding = (row) => ({
    ...finding(row),
    kindLabel: SIGNAL[row?.kind]?.[L] ?? "",
  });

  const unanswered = now.filter((item) => item.reasons.some((reason) => reason.key === "unanswered")).length;
  const kpis = [
    {
      key: "owed",
      label: ui.kOwed,
      value: now.length,
      sub: ui.owedSub(unanswered, now.length - unanswered),
      tone: "amber",
    },
    { key: "due", label: ui.kDue, value: promisesDue.length, sub: ui.laterSub(later.length), tone: "amber" },
    {
      key: "issues",
      label: ui.kIssues,
      value: issues.length,
      sub: issueKinds.length
        ? issueKinds
            .slice(0, 2)
            .map((kind) => `${kind.short} ${kind.count}`)
            .join("・")
        : ui.none,
      tone: "sky",
    },
    { key: "slow", label: ui.kSlow, value: slow.length, sub: slow.length ? ui.longest(longest) : ui.none, tone: "sky" },
    {
      key: "target",
      label: ui.kTarget,
      value: targets.length,
      sub: targets.length ? ui.targetCheck : ui.targetOk,
      tone: targets.length ? "rose" : "emerald",
    },
  ];

  const shops = countsBy(now, "shop").map(([shop, count]) => {
    const first = now.find((item) => item.shop === shop);
    return { shop, count, platform: first.platform, shopName: first.shopName };
  });
  const threadCount = num(report.threadCount) ?? 0;
  const readByAi = num(report.readByAi) ?? threadCount;

  return {
    lang: L,
    day: report.day,
    dayLabel: dayLabel(report.day, L),
    generated: String(report.generatedAtJST ?? ""),
    threadCount,
    aiMissing: Math.max(0, threadCount - readByAi),
    unread: arr(report.sources)
      .filter((source) => source?.status !== "ready")
      .map((source) =>
        source?.platform === "mercari" ? `${source.shopName}（${ui.mercari}）` : String(source?.shopName ?? ""),
      ),
    headline: text(boss.summary?.headline, L),
    business: text(boss.summary?.business, L),
    points: arr(boss.summary?.points)
      .map((point) => text(point, L))
      .filter(Boolean),
    kpis,
    sections: { s1: now.length, s2: issues.length, s3: signals.length },
    now,
    handledCount: now.filter((item) => item.handled).length,
    shops,
    promisesDue,
    later,
    issues,
    issueKinds,
    slow,
    typos,
    targets,
    signals,
    products,
    delays: arr(boss.delaysByProduct).map((row) => ({
      product: String(row?.product ?? ""),
      count: num(row?.count) ?? 0,
    })),
    productIssues: arr(boss.productIssues).map(signalFinding),
    cancellations: arr(boss.cancellations).map(signalFinding),
    risks: arr(boss.complaintRisk).map(signalFinding),
    chances: arr(boss.opportunities).map(signalFinding),
  };
}
