// @vitest-environment jsdom

import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { useSWR, push, router } = vi.hoisted(() => {
  const pushFn = vi.fn();
  return { useSWR: vi.fn(), push: pushFn, router: { query: {}, pathname: "/inquiry-report", push: pushFn } };
});

vi.mock("swr", () => ({ default: useSWR }));
vi.mock("next/router", () => ({ useRouter: () => router }));

import InquiryReport from "./report";

const widget = { type: "uoattention", service_group: "運営", service_name: "対応", index: "0" };

// Synthetic only: invented shops, products and wording, never real customer text (public repo).
function thread(n, overrides = {}) {
  return {
    id: `000000-20261217-${String(n).padStart(8, "0")}o`,
    platform: "rakuten",
    shop: n % 2 ? "本店" : "2号店",
    topic: "delivery",
    orderNumber: `order-${n}`,
    products: [{ number: `case-${n}`, url: `https://item.rakuten.co.jp/example/case-${n}/` }],
    reasons: ["unanswered"],
    waitingHours: n,
    mood: "calm",
    action: { ja: `対応その${n}`, zh: `处理${n}` },
    ...overrides,
  };
}

function report(overrides = {}) {
  return {
    ok: true,
    day: "2026-12-17",
    generatedAtJST: "12/18 07:18",
    threadCount: 30,
    readByAi: 30,
    sources: [{ platform: "rakuten", shopName: "本店", status: "ready" }],
    now: {
      threads: Array.from({ length: 12 }, (_, index) => thread(index + 1)),
      promisesDue: [{ ...thread(40), due: "2026-12-17", ja: "本日発送のお約束", zh: "今天发货" }],
    },
    promisesLater: [],
    cs: {
      replyIssues: [
        { ...thread(50), kind: "off_topic", certainty: "sure", quote: "引用文", ja: "補足の提案", zh: "补充建议" },
      ],
      slowReplies: [{ ...thread(60), hours: 30, askedAt: "12/15 09:00", repliedAt: "12/16 15:00" }],
      typos: [{ wrong: "こととになり", right: "ことになり", count: 2, threads: [] }],
      nameMismatch: [],
      wrongShop: [],
    },
    boss: {
      summary: { headline: { ja: "見出し", zh: "标题" }, points: [{ ja: "要点その一", zh: "要点一" }] },
      signalCounts: { stock_delay: 3 },
      products: [],
      productIssues: [],
      delaysByProduct: [],
      cancellations: [],
      complaintRisk: [],
      opportunities: [{ ...thread(70), kind: "sales_opportunity", ja: "まとめ買いのご相談", zh: "批量采购咨询" }],
    },
    ...overrides,
  };
}

function serve({ data = report(), error = undefined, open = undefined } = {}) {
  useSWR.mockImplementation((url) => {
    if (!url) return { data: undefined, error: undefined };
    if (url.includes("endpoint=inquiries")) return { data: open, error: undefined };
    return { data, error };
  });
}

describe("components/inquiry-report/report", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    router.query = {};
  });

  it("reads the newest report through the widget's proxy, and a given day by its segment", () => {
    serve();
    render(<InquiryReport widget={widget} />);
    expect(useSWR.mock.calls[0][0]).toMatch(/endpoint=audit$/);

    vi.clearAllMocks();
    serve();
    render(<InquiryReport widget={widget} initialDay="2026-12-10" />);
    const url = useSWR.mock.calls[0][0];
    expect(url).toContain("endpoint=auditDay");
    expect(decodeURIComponent(url)).toContain('segments={"day":"2026-12-10"}');
  });

  it("keeps a table of contents beside the report on wide screens", () => {
    serve();
    render(<InquiryReport widget={widget} />);

    const toc = screen.getByRole("navigation", { name: "目次" });
    expect(toc.className).toContain("lg:sticky");
    for (const id of [
      "pts",
      "s1",
      "s1d",
      "s2",
      "s2i",
      "s2s",
      "s2t",
      "s2n",
      "s3",
      "s3p",
      "s3r",
      "s3o",
      "s3i",
      "s3c",
      "s3l",
    ]) {
      expect(toc.querySelector(`a[href="#${id}"]`), id).not.toBeNull();
      expect(document.getElementById(id), id).not.toBeNull();
    }
  });

  it("previews ten follow-ups, narrows them by shop and shows the rest on demand", () => {
    serve();
    render(<InquiryReport widget={widget} />);

    expect(screen.getAllByText(/^対応その/)).toHaveLength(10);
    fireEvent.click(screen.getByRole("button", { name: "さらに 2 件を表示" }));
    expect(screen.getAllByText(/^対応その/)).toHaveLength(12);

    fireEvent.click(screen.getByRole("button", { name: "2号店 6" }));
    expect(screen.getAllByText(/^対応その/)).toHaveLength(6);
  });

  it("hides what the live list shows as answered since, and shows it again on request", () => {
    // every thread but the first is still waiting
    const items = Array.from({ length: 11 }, (_, index) => ({ id: thread(index + 2).id }));
    const sources = ["本店", "2号店"].map((shopName) => ({ platform: "rakuten", shopName, status: "ready" }));
    serve({ open: { ok: true, partial: false, sources, items } });
    render(<InquiryReport widget={widget} />);

    expect(screen.queryByText("対応その1")).not.toBeInTheDocument();
    const toggle = screen.getByRole("checkbox", { name: "対応済みを隠す（1件）" });
    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole("button", { name: /さらに/ }));
    const card = screen.getByText("対応その1").closest("article");
    expect(within(card).getByText("対応済み")).toBeInTheDocument();
  });

  it("links a product to its page and keeps every section's findings", () => {
    serve();
    render(<InquiryReport widget={widget} />);

    expect(screen.getByRole("link", { name: "case-1" })).toHaveAttribute(
      "href",
      "https://item.rakuten.co.jp/example/case-1/",
    );
    expect(screen.getByText("補足の提案")).toBeInTheDocument();
    expect(screen.getByText("該当箇所「引用文」")).toBeInTheDocument();
    expect(screen.getByText("まとめ買いのご相談")).toBeInTheDocument();
    expect(screen.getByText("30 時間")).toBeInTheDocument();
  });

  it("says when a day has no report yet and steps between days", () => {
    const notFound = { message: "HTTP Error", data: '{"ok":false,"error":{"code":"INQUIRY_AUDIT_NOT_FOUND"}}' };
    serve({ data: { error: notFound }, error: notFound });
    router.query = { day: "2026-12-10" };
    render(<InquiryReport widget={widget} />);

    expect(screen.getByText(/12\/10（木） の日報はまだありません/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "前の日" }));
    expect(push).toHaveBeenCalledWith({ pathname: "/inquiry-report", query: { day: "2026-12-09" } }, undefined, {
      shallow: true,
    });
  });

  it("switches to Chinese and remembers the choice", () => {
    serve();
    render(<InquiryReport widget={widget} />);

    fireEvent.click(screen.getByRole("button", { name: "中文" }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("客户咨询日报");
    expect(screen.getByText("处理1")).toBeInTheDocument();
    expect(document.cookie).toContain("inquiry_report_lang=zh");
  });
});
