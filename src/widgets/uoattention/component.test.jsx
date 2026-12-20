// @vitest-environment jsdom

import { fireEvent, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "test-utils/render-with-providers";

const { useWidgetAPI } = vi.hoisted(() => ({ useWidgetAPI: vi.fn() }));

vi.mock("utils/proxy/use-widget-api", () => ({
  default: useWidgetAPI,
}));

import { TabContext } from "utils/contexts/tab";

import Component from "./component";

const service = { widget: { type: "uoattention", refreshInterval: 60000 } };

const okSource = {
  ok: true,
  stale: false,
  updatedAtJST: "2026-07-31 14:20 JST",
  lastAttemptAtJST: "2026-07-31 14:20 JST",
  coveredShopCount: 2,
  lastError: null,
};

function snapshot(overrides = {}) {
  return {
    ok: true,
    partial: false,
    status: "critical",
    generatedAtJST: "2026-07-31 14:20 JST",
    shopCount: 2,
    summary: {
      pendingOrderCount: 0,
      unansweredInquiryCount: 1,
      overdueInquiryCount: 0,
      unrepliedReviewCount: 9,
      productReviewCount: 7,
      shopReviewCount: 2,
      reviewCountByRating: { 1: 4, 2: 3, 3: 2 },
    },
    sources: { mainMenu: okSource, reviews: okSource },
    shops: [
      {
        shopName: "3911",
        status: "critical",
        pendingOrderCount: 0,
        unansweredInquiryCount: 0,
        overdueInquiryCount: 0,
        unrepliedReviewCount: 8,
        productReviewCount: 7,
        shopReviewCount: 1,
        reviewCountByRating: { 1: 3, 2: 3, 3: 2 },
        lastError: null,
      },
      {
        shopName: "0406",
        status: "attention",
        pendingOrderCount: 0,
        unansweredInquiryCount: 1,
        overdueInquiryCount: 0,
        unrepliedReviewCount: 1,
        productReviewCount: 0,
        shopReviewCount: 1,
        reviewCountByRating: { 1: 1, 2: 0, 3: 0 },
        lastError: null,
      },
    ],
    recentReviews: [
      {
        reviewId: "rvw_0001",
        shopName: "3911",
        reviewType: "product",
        rating: 1,
        postedAtJST: "2026-07-31 09:12 JST",
        itemManagementNumber: "sample-001",
        itemName: "サンプル商品",
        excerpt: "synthetic one star",
        reviewUrl: "https://review.rakuten.co.jp/item/1/2_2/rvw_0001/",
      },
      {
        reviewId: "rvw_0002",
        shopName: "0406",
        reviewType: "shop",
        rating: 3,
        postedAtJST: "2026-07-30 20:44 JST",
        itemManagementNumber: null,
        itemName: null,
        excerpt: "synthetic three star",
        reviewUrl: null,
      },
    ],
    lastError: null,
    ...overrides,
  };
}

// a shop with nothing to handle
function clearShop(shopName, overrides = {}) {
  return {
    shopName,
    status: "normal",
    pendingOrderCount: 0,
    unansweredInquiryCount: 0,
    overdueInquiryCount: 0,
    unrepliedReviewCount: 0,
    productReviewCount: 0,
    shopReviewCount: 0,
    reviewCountByRating: { 1: 0, 2: 0, 3: 0 },
    lastError: null,
    ...overrides,
  };
}

const shopCards = () => screen.queryAllByTestId("shop-card");
const shopCard = (name) => shopCards().find((card) => within(card).getByTestId("shop-name").textContent === name);

function review(n, rating) {
  return {
    reviewId: `rvw_${String(n).padStart(4, "0")}`,
    shopName: n % 2 ? "3911" : "0406",
    reviewType: rating === 3 ? "shop" : "product",
    rating,
    postedAtJST: `2026-07-31 ${String(23 - n).padStart(2, "0")}:00 JST`,
    itemManagementNumber: rating === 3 ? null : `item-no-${n}`,
    itemName: `とても長い商品名がここに入ります その${n}`,
    excerpt: `excerpt ${n}`,
    reviewUrl: null,
  };
}

function mockData(data, mutate = vi.fn(), logos = undefined, inquiries = { data: undefined, error: undefined }) {
  useWidgetAPI.mockImplementation((_widget, endpoint) => {
    if (endpoint === "logos") return { data: logos, error: undefined, mutate: vi.fn() };
    if (endpoint === "inquiries") return { ...inquiries, mutate: vi.fn() };

    return { data, error: undefined, mutate };
  });

  return mutate;
}

// Synthetic only: invented numbers and messages, never real customer text (public repo).
function openInquiry(overrides = {}) {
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
    waitingSinceJST: "12/17 17:48",
    waitingMinutes: 1062,
    closedAt: null,
    messageCount: 1,
    merchantReplyCount: 0,
    hasAttachment: false,
    excerpt: "synthetic question one",
    ...overrides,
  };
}

function openInquiries(overrides = {}) {
  return {
    ok: true,
    partial: false,
    schemaVersion: 1,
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
      { platform: "rakuten", shopName: "3911", status: "ready", lastError: null, waitingCount: 2 },
      { platform: "mercari", shopName: "3911", status: "ready", lastError: null, waitingCount: 1 },
    ],
    items: [
      openInquiry({
        id: "inq-short",
        waitingMinutes: 35,
        orderNumber: "000000-20261218-0000000003",
        excerpt: "short wait",
      }),
      openInquiry({
        id: "inq-closed",
        kind: "closed_no_reply",
        waitingMinutes: null,
        closedAt: "2026-12-18T00:15:00.000Z",
        orderNumber: "000000-20261215-0000000009",
        excerpt: "closed thread",
      }),
      openInquiry({ id: "inq-long", excerpt: "long wait" }),
      openInquiry({
        platform: "mercari",
        id: "m-1",
        kind: "followup",
        type: "item",
        category: null,
        topic: "product",
        orderNumber: null,
        itemNumber: "m000000000",
        waitingMinutes: 800,
        excerpt: "mercari follow-up",
      }),
    ],
    ...overrides,
  };
}

const withInquiries = (data) => mockData(snapshot(), vi.fn(), undefined, { data, error: undefined });
const inquiryRows = () => screen.queryAllByTestId("inquiry-row");
const lane = (topic) => screen.getAllByTestId("inquiry-lane").find((el) => el.dataset.topic === topic);

function render() {
  return renderWithProviders(<Component service={service} />, { settings: { hideErrors: false } });
}

// A second widget entry shows the list of inquiries alone, for a tab of its own.
const listService = { widget: { ...service.widget, view: "inquiries" } };

function renderList() {
  return renderWithProviders(<Component service={listService} />, { settings: { hideErrors: false } });
}

describe("widgets/uoattention/component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reads the attention endpoint", () => {
    mockData(snapshot());
    render();

    expect(useWidgetAPI).toHaveBeenCalledWith(service.widget, "attention", { refreshInterval: 60000 });
  });

  it("renders the headline total and the snapshot time", () => {
    mockData(snapshot());
    render();

    expect(screen.getByText("uoattention.openTotal")).toBeInTheDocument();
    // 0 pending + 1 inquiry + 9 reviews, in the hero only: the shop board repeats no company totals.
    expect(screen.getAllByText("10")).toHaveLength(1);
    expect(screen.getAllByText("2026-07-31 14:20 JST").length).toBeGreaterThan(0);
  });

  it("renders unknown counts as an em dash instead of zero", () => {
    mockData(
      snapshot({
        summary: {
          pendingOrderCount: null,
          unansweredInquiryCount: null,
          overdueInquiryCount: null,
          unrepliedReviewCount: null,
          productReviewCount: null,
          shopReviewCount: null,
          reviewCountByRating: { 1: null, 2: null, 3: null },
        },
      }),
    );
    render();

    expect(screen.getAllByText("—").length).toBeGreaterThan(0);
    expect(screen.getByText("uoattention.totalExcludesUnknown")).toBeInTheDocument();
  });

  it("shows the partial badge only when the snapshot is partial", () => {
    mockData(snapshot());
    const { unmount } = render();

    expect(screen.queryByText("uoattention.partial")).not.toBeInTheDocument();
    unmount();

    mockData(snapshot({ partial: true }));
    render();

    expect(screen.getByText("uoattention.partial")).toBeInTheDocument();
  });

  it("always shows both source freshness chips", () => {
    mockData(snapshot());
    render();

    expect(screen.getByText("uoattention.sourceMainMenu")).toBeInTheDocument();
    expect(screen.getByText("uoattention.sourceReviews")).toBeInTheDocument();
  });

  it("gives each shop with something to handle a card and folds the rest into one line", () => {
    mockData(snapshot({ shopCount: 4, shops: [...snapshot().shops, clearShop("hagumi"), clearShop("kurumu")] }));
    render();

    expect(shopCards().map((card) => within(card).getByTestId("shop-name").textContent)).toEqual(["3911", "0406"]);
    const quiet = screen.getByTestId("quiet-shops");
    expect(within(quiet).getByText("uoattention.quietShops")).toBeInTheDocument();
    expect(within(quiet).getByText("hagumi")).toBeInTheDocument();
    expect(within(quiet).getByText("kurumu")).toBeInTheDocument();
  });

  it("drops the company totals row and shows the coverage beside the title", () => {
    mockData(snapshot());
    render();

    expect(screen.queryByText("uoattention.total")).not.toBeInTheDocument();
    expect(screen.getByText("uoattention.byShop").parentElement).toHaveTextContent("uoattention.covered");
  });

  it("adds Mercari's source, its share of the inquiries and its shop card once it is on the snapshot", () => {
    const base = snapshot();
    mockData(
      snapshot({
        summary: { ...base.summary, allPlatformUnansweredInquiryCount: 2 },
        sources: { ...base.sources, mercariInquiries: okSource },
        mercariInquiries: {
          ok: true,
          enabled: true,
          summary: { unansweredInquiryCount: 1, inProgressInquiryCount: 45 },
          shops: [
            {
              configId: "cfg-1",
              shopName: "3911",
              enabled: true,
              status: "ready",
              unansweredInquiryCount: 1,
              inProgressInquiryCount: 45,
              overdueInquiryCount: null,
              lastError: null,
            },
          ],
        },
      }),
    );
    render();

    expect(screen.getByText("uoattention.sourceMercari")).toBeInTheDocument();
    expect(screen.getByText(/uoattention\.mercariShare/)).toBeInTheDocument();
    // 楽天's 3911 and Mercari's 3911 each get a card; only Mercari's is tagged
    const cards = shopCards().filter((card) => within(card).getByTestId("shop-name").textContent === "3911");
    expect(cards).toHaveLength(2);
    const mercari = cards.find((card) => within(card).queryByText("uoattention.platformMercari"));
    expect(within(mercari).getByText("uoattention.inquiriesShort")).toBeInTheDocument();
    expect(within(mercari).getByText("uoattention.inquiriesHandling")).toBeInTheDocument();
    expect(within(mercari).getByText("45")).toBeInTheDocument();
    // Mercari has no overdue measure: the card never shows one, not even as a dash
    expect(within(mercari).queryByText(/uoattention\.overdue/)).not.toBeInTheDocument();
  });

  it("shows no Mercari source chip while the snapshot has none", () => {
    mockData(snapshot());
    render();

    expect(screen.queryByText("uoattention.sourceMercari")).not.toBeInTheDocument();
    expect(screen.queryByText(/uoattention\.mercariShare/)).not.toBeInTheDocument();
  });

  it("lists only the counts a shop actually has on its card", () => {
    mockData(snapshot());
    render();

    // 3911 has unreplied reviews and nothing else
    const card = shopCard("3911");
    expect(within(card).getByText("uoattention.reviews")).toBeInTheDocument();
    expect(within(card).getByText("2★3")).toBeInTheDocument();
    expect(within(card).queryByText("uoattention.pendingOrders")).not.toBeInTheDocument();
    expect(within(card).queryByText("uoattention.inquiriesShort")).not.toBeInTheDocument();
    expect(within(card).getByTestId("shop-total")).toHaveTextContent("8");
  });

  it("calls out overdue inquiries on the card", () => {
    const [, second] = snapshot().shops;
    mockData(snapshot({ shops: [{ ...second, unansweredInquiryCount: 3, overdueInquiryCount: 2 }] }));
    render();

    expect(within(shopCard("0406")).getByText("uoattention.overdue 2")).toBeInTheDocument();
  });

  it("keeps a shop with unknown counts on a card, as dashes", () => {
    const [first] = snapshot().shops;
    const unknown = { pendingOrderCount: null, unansweredInquiryCount: null, unrepliedReviewCount: null };
    mockData(snapshot({ shops: [{ ...first, status: "unknown", ...unknown, reviewCountByRating: {} }] }));
    render();

    expect(within(shopCard("3911")).getAllByText("—")).toHaveLength(4);
  });

  it("shows a shop's last error on its card", () => {
    mockData(snapshot({ shops: [clearShop("hagumi", { lastError: "RMS login failed" })] }));
    render();

    expect(within(shopCard("hagumi")).getByText("RMS login failed")).toBeInTheDocument();
    expect(screen.queryByTestId("quiet-shops")).not.toBeInTheDocument();
  });

  it("leaves the shop board out when the snapshot lists no shops", () => {
    mockData(snapshot({ shops: [] }));
    render();

    expect(screen.queryByText("uoattention.byShop")).not.toBeInTheDocument();
  });

  it("shows just the all-clear line when no shop needs handling", () => {
    mockData(snapshot({ shops: [clearShop("hagumi"), clearShop("kurumu")] }));
    render();

    expect(shopCards()).toHaveLength(0);
    expect(screen.getByTestId("quiet-shops")).toHaveTextContent("hagumi");
  });

  it("filters the review feed by rating", () => {
    mockData(snapshot());
    render();

    expect(screen.getByText("synthetic one star")).toBeInTheDocument();
    expect(screen.getByText("synthetic three star")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "1★ 4" }));

    expect(screen.getByText("synthetic one star")).toBeInTheDocument();
    expect(screen.queryByText("synthetic three star")).not.toBeInTheDocument();
  });

  it("distinguishes an unavailable review source from an empty feed", () => {
    mockData(
      snapshot({
        sources: { mainMenu: okSource, reviews: { ...okSource, ok: false, lastError: "review refresh failed" } },
        recentReviews: [],
      }),
    );
    render();

    expect(screen.getByText("uoattention.reviewsUnavailable")).toBeInTheDocument();
    expect(screen.queryByText("uoattention.reviewsNone")).not.toBeInTheDocument();
  });

  it("renders no outbound links in the review feed", () => {
    mockData(snapshot());
    const { container } = render();

    expect(container.querySelectorAll("a")).toHaveLength(0);
  });

  it("identifies the reviewed item by management number, never by its full title", () => {
    mockData(snapshot({ recentReviews: [review(1, 1), review(2, 3)] }));
    render();

    expect(screen.getByText("item-no-1")).toBeInTheDocument();
    expect(screen.queryByText(/とても長い商品名/)).not.toBeInTheDocument();
    // A shop review carries no management number.
    expect(screen.getByText("uoattention.noItem")).toBeInTheDocument();
  });

  it("previews six reviews and reveals the rest on demand", () => {
    mockData(snapshot({ recentReviews: Array.from({ length: 9 }, (_, i) => review(i + 1, 1)) }));
    render();

    expect(screen.getAllByText(/^excerpt \d$/)).toHaveLength(6);

    fireEvent.click(screen.getByRole("button", { name: "uoattention.showMore" }));

    expect(screen.getAllByText(/^excerpt \d$/)).toHaveLength(9);

    fireEvent.click(screen.getByRole("button", { name: "uoattention.showLess" }));

    expect(screen.getAllByText(/^excerpt \d$/)).toHaveLength(6);
  });

  it("labels the all-filter with the counted total, not the number of rows it received", () => {
    // 20 detail rows but 27 counted unreplied reviews — the label must match the headline.
    mockData(
      snapshot({
        summary: { ...snapshot().summary, unrepliedReviewCount: 27, reviewCountByRating: { 1: 9, 2: 9, 3: 9 } },
        recentReviews: Array.from({ length: 20 }, (_, i) => review(i + 1, (i % 3) + 1)),
      }),
    );
    render();

    expect(screen.getByRole("button", { name: "uoattention.all 27" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "uoattention.all 20" })).not.toBeInTheDocument();
    expect(screen.getByText("uoattention.feedTruncated")).toBeInTheDocument();
  });

  it("stays quiet about truncation when the feed is complete", () => {
    mockData(
      snapshot({
        recentReviews: [review(1, 1), review(2, 2)],
        summary: { ...snapshot().summary, unrepliedReviewCount: 2 },
      }),
    );
    render();

    expect(screen.queryByText("uoattention.feedTruncated")).not.toBeInTheDocument();
  });

  it("hides the reveal button when everything already fits", () => {
    mockData(snapshot({ recentReviews: [review(1, 1), review(2, 2)] }));
    render();

    expect(screen.queryByRole("button", { name: "uoattention.showMore" })).not.toBeInTheDocument();
  });

  it("collapses the feed again when the rating filter narrows", () => {
    const reviews = [...Array.from({ length: 8 }, (_, i) => review(i + 1, 1)), review(9, 2)];
    mockData(snapshot({ recentReviews: reviews }));
    render();

    fireEvent.click(screen.getByRole("button", { name: "uoattention.showMore" }));
    expect(screen.getAllByText(/^excerpt \d$/)).toHaveLength(9);

    fireEvent.click(screen.getByRole("button", { name: "1★ 4" }));

    expect(screen.getAllByText(/^excerpt \d$/)).toHaveLength(6);
    expect(screen.getByRole("button", { name: "uoattention.showMore" })).toBeInTheDocument();
  });

  it("expands a single review in place when its card is clicked", () => {
    mockData(snapshot({ recentReviews: [review(1, 1)] }));
    render();

    const card = screen.getByText("excerpt 1").closest("button");

    expect(card).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText("excerpt 1")).toHaveClass("line-clamp-2");

    fireEvent.click(card);

    expect(card).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("excerpt 1")).not.toHaveClass("line-clamp-2");

    fireEvent.click(card);

    expect(screen.getByText("excerpt 1")).toHaveClass("line-clamp-2");
  });

  it("shows a shop logo when one is available and falls back to an initial otherwise", () => {
    mockData(snapshot(), vi.fn(), { shops: [{ shopName: "3911", logoUrl: "https://cabinet.example/3911.jpg" }] });
    const { container } = render();

    const logos = [...container.querySelectorAll("img")].map((img) => img.getAttribute("src"));

    expect(logos).toContain("https://cabinet.example/3911.jpg");
    // 0406 has no logo → initial-letter fallback instead of a broken image.
    expect(logos).not.toContain(null);
    expect(screen.getAllByText("0").length).toBeGreaterThan(0);
  });

  it("re-reads the snapshot when the refresh button is clicked", () => {
    const mutate = mockData(snapshot());
    render();

    fireEvent.click(screen.getByRole("button", { name: "uoattention.refresh" }));

    expect(mutate).toHaveBeenCalledOnce();
  });

  it("renders a skeleton while there is no data", () => {
    mockData(undefined);
    const { container } = render();

    expect(container.querySelectorAll(".animate-pulse").length).toBeGreaterThan(0);
  });

  it("renders the error container when the request fails", () => {
    useWidgetAPI.mockReturnValue({ data: undefined, error: { message: "boom" }, mutate: vi.fn() });
    render();

    expect(screen.queryByText("uoattention.openTotal")).not.toBeInTheDocument();
  });

  describe("the list of inquiries awaiting a reply (view: inquiries)", () => {
    it("reads the open-inquiries endpoint on the widget's interval, and not the attention snapshot", () => {
      withInquiries(openInquiries());
      renderList();

      expect(useWidgetAPI).toHaveBeenCalledWith(listService.widget, "inquiries", { refreshInterval: 60000 });
      // an empty endpoint is how a widget tells useWidgetAPI to read nothing
      expect(useWidgetAPI).toHaveBeenCalledWith(listService.widget, "", { refreshInterval: 60000 });
      expect(useWidgetAPI).not.toHaveBeenCalledWith(listService.widget, "attention", expect.anything());
      // the list is the whole widget: none of the main view comes with it
      expect(screen.queryByText("uoattention.openTotal")).not.toBeInTheDocument();
      expect(screen.queryByText("uoattention.byShop")).not.toBeInTheDocument();
      expect(screen.queryByTestId("inquiry-summary")).not.toBeInTheDocument();
    });

    it("puts the waiting inquiries in four lanes by topic", () => {
      withInquiries(openInquiries());
      renderList();

      expect(screen.getAllByTestId("inquiry-lane").map((el) => el.dataset.topic)).toEqual([
        "delivery",
        "returns",
        "product",
        "other",
      ]);
      expect(screen.getAllByTestId("lane-count").map((el) => el.textContent)).toEqual(["2", "0", "1", "0"]);

      // longest wait first inside a lane
      const delivery = within(lane("delivery")).getAllByTestId("inquiry-row");
      expect(delivery.map((row) => within(row).getByTestId("inquiry-wait").textContent)).toEqual([
        "uoattention.openInquiries.wait.hours",
        "uoattention.openInquiries.wait.minutes",
      ]);
      // when the message arrived is one hover away
      expect(within(delivery[0]).getByTestId("inquiry-wait")).toHaveAttribute("title", "12/17 17:48");
      expect(within(delivery[0]).getByText("long wait")).toBeInTheDocument();
      expect(within(delivery[1]).getByText("short wait")).toBeInTheDocument();

      const [mercari] = within(lane("product")).getAllByTestId("inquiry-row");
      expect(within(mercari).getByText("uoattention.platformMercari")).toBeInTheDocument();
      expect(within(mercari).getByText("m000000000")).toBeInTheDocument();
      expect(within(mercari).getByText("uoattention.openInquiries.kind.followup")).toBeInTheDocument();
      expect(within(mercari).getByText("uoattention.openInquiries.ref.item")).toBeInTheDocument();

      expect(screen.getByTestId("inquiries-waiting")).toHaveTextContent("3");
    });

    it("draws each lane's waits as one bar split by length, and marks only the late rows", () => {
      withInquiries(
        openInquiries({
          items: [
            openInquiry({ id: "d-day", waitingMinutes: 1500 }),
            openInquiry({ id: "d-half", waitingMinutes: 800 }),
            openInquiry({ id: "d-half-2", waitingMinutes: 760 }),
            openInquiry({ id: "r", topic: "returns", waitingMinutes: 800 }),
            openInquiry({ id: "p", topic: "product", waitingMinutes: 30 }),
          ],
        }),
      );
      renderList();

      const split = (topic) => within(lane(topic)).queryByTestId("lane-split");
      const parts = (topic) => [...split(topic).children].map((el) => [el.dataset.bucket, el.style.flexGrow]);
      // shortest waits first, each part as wide as its share; a group with nothing draws nothing
      expect(parts("delivery")).toEqual([
        ["warn", "2"],
        ["critical", "1"],
      ]);
      expect(parts("product")).toEqual([["normal", "1"]]);
      expect(split("delivery")).toHaveAttribute(
        "aria-label",
        "uoattention.openInquiries.bucket.normal 0、uoattention.openInquiries.bucket.warn 2、uoattention.openInquiries.bucket.critical 1",
      );
      // an empty lane has no bar, and says nothing is waiting
      expect(split("other")).toBeNull();
      expect(within(lane("other")).getByText("uoattention.openInquiries.laneEmpty")).toBeInTheDocument();

      // a day or more is a solid chip, half a day a tinted one, anything shorter a quiet one
      const [day, half] = within(lane("delivery")).getAllByTestId("inquiry-wait");
      const short = within(lane("product")).getByTestId("inquiry-wait");
      expect(day).toHaveClass("bg-rose-600", "text-white");
      expect(half.dataset.bucket).toBe("warn");
      expect(half).toHaveClass("text-amber-600");
      expect(half).not.toHaveClass("bg-rose-600");
      expect(short).not.toHaveClass("bg-rose-600");
      expect(short).not.toHaveClass("text-amber-600");
      // the same colour runs down the row's left edge, like a shop card's status
      const edge = (row) => row.style.borderLeftColor;
      const [dayRow, halfRow] = within(lane("delivery")).getAllByTestId("inquiry-row");
      expect(edge(dayRow)).not.toBe(edge(halfRow));
      expect(edge(halfRow)).not.toBe(edge(within(lane("product")).getByTestId("inquiry-row")));
      // and each lane's head wears the topic's own colour, none of them a status colour
      const head = (topic) => lane(topic).firstElementChild.className;
      expect(head("delivery")).toMatch(/sky/);
      expect(head("returns")).toMatch(/violet/);
      expect(head("product")).toMatch(/teal/);
      for (const topic of ["delivery", "returns", "product", "other"]) expect(head(topic)).not.toMatch(/rose|amber/);
    });

    it("tags a row with its category only where the lane does not already say it", () => {
      withInquiries(
        openInquiries({
          items: [openInquiry({ id: "d" }), openInquiry({ id: "o", topic: "other", category: "店舗サービス" })],
        }),
      );
      renderList();

      expect(screen.queryByText("送料・商品配送")).not.toBeInTheDocument();
      expect(within(lane("other")).getByText("店舗サービス")).toBeInTheDocument();
    });

    it("does not call an empty lane clear while a shop could not be read", () => {
      withInquiries(
        openInquiries({
          partial: true,
          sources: [
            { platform: "rakuten", shopName: "3911", status: "ready", lastError: null, waitingCount: 2 },
            { platform: "rakuten", shopName: "kurumu", status: "error", lastError: "RMS_API_AUTH_FAILED" },
          ],
        }),
      );
      renderList();

      expect(within(lane("returns")).getByTestId("lane-count")).toHaveTextContent("0");
      expect(screen.queryByText("uoattention.openInquiries.laneEmpty")).not.toBeInTheDocument();
    });

    it("keeps the order number as selectable text and the card free of buttons around it", () => {
      withInquiries(openInquiries());
      const { container } = renderList();

      // no product is known for these rows, so each falls back to the number to look it up by
      const number = screen.getByText("000000-20261201-0000000001");
      expect(number.closest("button")).toBeNull();
      expect(number).toHaveClass("select-all");
      expect(container.querySelectorAll("button button")).toHaveLength(0);
      expect(container.querySelectorAll("a")).toHaveLength(0);
    });

    const withProducts = (products, productCount = products.length) =>
      withInquiries(
        openInquiries({ items: [openInquiry({ id: "inq-long", excerpt: "long wait", products, productCount })] }),
      );

    it("names the product an inquiry is about as a link to its public page, in place of the order number", () => {
      withProducts(
        [
          { url: "https://item.rakuten.co.jp/shopname/case-01", number: "case-01", name: "Synthetic case 01" },
          { url: "https://item.rakuten.co.jp/shopname/film-02", number: "film-02", name: "Synthetic film 02" },
        ],
        4,
      );
      renderList();

      const [row] = inquiryRows();
      const line = within(row).getByTestId("inquiry-ref");
      const link = within(line).getByRole("link", { name: "case-01" });
      expect(link).toHaveAttribute("href", "https://item.rakuten.co.jp/shopname/case-01");
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
      // by management number, like the review feed; the full name is one hover away
      expect(link).toHaveAttribute("title", "Synthetic case 01");
      expect(within(line).getByText("uoattention.openInquiries.ref.item")).toBeInTheDocument();
      // the order holds four lines: the row names one and counts the rest
      expect(within(line).getByText("uoattention.openInquiries.moreProducts")).toBeInTheDocument();
      expect(within(row).queryByText("000000-20261201-0000000001")).not.toBeInTheDocument();
      expect(within(row).queryByRole("link", { name: "film-02" })).not.toBeInTheDocument();
      // a link never sits inside the button that expands the message
      expect(link.closest("button")).toBeNull();
    });

    it("adds the other products and the order number once the row is opened", () => {
      withProducts([
        { url: "https://item.rakuten.co.jp/shopname/case-01", number: "case-01", name: "Synthetic case 01" },
        { url: "https://item.rakuten.co.jp/shopname/film-02", number: "film-02", name: "Synthetic film 02" },
      ]);
      renderList();

      const [row] = inquiryRows();
      expect(within(row).queryByTestId("inquiry-more")).not.toBeInTheDocument();

      fireEvent.click(within(row).getByText("long wait"));

      const more = within(row).getByTestId("inquiry-more");
      expect(within(more).getByRole("link", { name: "film-02" })).toHaveAttribute(
        "href",
        "https://item.rakuten.co.jp/shopname/film-02",
      );
      const number = within(more).getByText("000000-20261201-0000000001");
      expect(number).toHaveClass("select-all");
      expect(within(more).queryByRole("link", { name: "case-01" })).not.toBeInTheDocument();
    });

    it("names a product without a public page as plain text, and never links anywhere else", () => {
      withProducts([{ url: "https://evil.example/case-01", number: "case-01", name: "Synthetic case 01" }]);
      const { container } = renderList();

      expect(within(inquiryRows()[0]).getByText("case-01")).toBeInTheDocument();
      expect(container.querySelectorAll("a")).toHaveLength(0);
    });

    it("shows the shop's logo beside its name, and Mercari's own mark for a Mercari shop", () => {
      mockData(
        snapshot(),
        vi.fn(),
        { shops: [{ shopName: "3911", logoUrl: "https://cabinet.example/3911.jpg" }] },
        { data: openInquiries(), error: undefined },
      );
      renderList();

      const logoOf = (row) => row.querySelector("img")?.getAttribute("src");
      const [rakutenRow] = within(lane("delivery")).getAllByTestId("inquiry-row");
      const [mercariRow] = within(lane("product")).getAllByTestId("inquiry-row");
      expect(logoOf(rakutenRow)).toBe("https://cabinet.example/3911.jpg");
      expect(logoOf(mercariRow)).toBeTruthy();
      expect(logoOf(mercariRow)).not.toBe("https://cabinet.example/3911.jpg");
    });

    it("expands an excerpt in place when clicked", () => {
      withInquiries(openInquiries());
      renderList();

      const excerpt = screen.getByText("long wait");
      expect(excerpt).toHaveClass("line-clamp-2");
      fireEvent.click(excerpt);
      expect(excerpt).not.toHaveClass("line-clamp-2");
      expect(excerpt).toHaveAttribute("aria-expanded", "true");
    });

    it("lists every row of a lane, longest wait first, with nothing to reveal", () => {
      const items = [
        ...Array.from({ length: 5 }, (_, i) =>
          openInquiry({ id: `inq-${i}`, waitingMinutes: 100 + i, excerpt: `inquiry ${i}` }),
        ),
        ...Array.from({ length: 4 }, (_, i) =>
          openInquiry({ id: `ret-${i}`, topic: "returns", waitingMinutes: 50 + i, excerpt: `return ${i}` }),
        ),
      ];
      withInquiries(openInquiries({ items, summary: { ...openInquiries().summary, waitingCount: 9 } }));
      renderList();

      const textsIn = (topic) =>
        within(lane(topic))
          .getAllByTestId("inquiry-row")
          .map((row) => row.querySelector("button").textContent);
      expect(textsIn("delivery")).toEqual(["inquiry 4", "inquiry 3", "inquiry 2", "inquiry 1", "inquiry 0"]);
      expect(textsIn("returns")).toEqual(["return 3", "return 2", "return 1", "return 0"]);
      // the only buttons in a lane are the messages themselves
      expect(within(lane("delivery")).getAllByRole("button")).toHaveLength(5);
      expect(within(lane("product")).queryByRole("button")).toBeNull();
    });

    const bucketCounts = () =>
      [...screen.getByTestId("inquiry-buckets").children].map((el) => [el.dataset.bucket, el.lastChild.textContent]);

    it("splits the total into three groups that add up, and says when it was read", () => {
      withInquiries(openInquiries());
      renderList();

      expect(bucketCounts()).toEqual([
        ["normal", "2"],
        ["warn", "1"],
        ["critical", "0"],
      ]);
      const read = screen.getByTitle("2026-12-18 11:30 JST");
      expect(read).toHaveTextContent("uoattention.openInquiries.updatedAt");
      expect(read).toHaveTextContent("uoattention.openInquiries.updatedEvery");
    });

    it("counts a day-long wait once, in its own group", () => {
      withInquiries(openInquiries({ summary: { ...openInquiries().summary, over12hCount: 2, over24hCount: 1 } }));
      renderList();

      expect(bucketCounts()).toEqual([
        ["normal", "1"],
        ["warn", "1"],
        ["critical", "1"],
      ]);
    });

    it("shows no split when a count behind it is unknown", () => {
      withInquiries(openInquiries({ summary: { ...openInquiries().summary, over24hCount: null } }));
      renderList();

      expect(screen.queryByTestId("inquiry-buckets")).not.toBeInTheDocument();
    });

    it("says so calmly when nothing is waiting", () => {
      withInquiries(
        openInquiries({
          items: [],
          summary: { ...openInquiries().summary, waitingCount: 0, over12hCount: 0, closedNoReplyCount: 0 },
        }),
      );
      renderList();

      expect(screen.getByText("uoattention.openInquiries.none")).toBeInTheDocument();
      // four empty lanes would say the same thing four times
      expect(screen.queryByTestId("inquiry-lane")).not.toBeInTheDocument();
      expect(screen.queryByTestId("inquiry-buckets")).not.toBeInTheDocument();
      expect(screen.queryByText("uoattention.openInquiries.closedNoReply")).not.toBeInTheDocument();
    });

    it("does not call it all clear while a shop could not be read", () => {
      withInquiries(
        openInquiries({
          items: [],
          partial: true,
          summary: { ...openInquiries().summary, waitingCount: 0, over12hCount: 0, closedNoReplyCount: 0 },
          sources: [
            { platform: "rakuten", shopName: "3911", status: "ready", lastError: null, waitingCount: 0 },
            { platform: "rakuten", shopName: "kurumu", status: "error", lastError: "RMS_API_AUTH_FAILED" },
          ],
        }),
      );
      renderList();

      expect(screen.queryByText("uoattention.openInquiries.none")).not.toBeInTheDocument();
      expect(screen.getByTestId("inquiry-source-problems")).toHaveTextContent("kurumu");
    });

    it("shows the widget's error, not the last list, when a re-read fails", () => {
      mockData(snapshot(), vi.fn(), undefined, { data: openInquiries(), error: new Error("HTTP 502") });
      renderList();

      expect(screen.queryByTestId("open-inquiries")).not.toBeInTheDocument();
      expect(screen.queryByText("long wait")).not.toBeInTheDocument();
    });

    it("shows a skeleton until the list arrives, and when the endpoint returns nothing usable", () => {
      for (const data of [undefined, { ok: false, items: [] }]) {
        withInquiries(data);
        const { container, unmount } = renderList();

        expect(screen.queryByTestId("open-inquiries")).not.toBeInTheDocument();
        expect(container.querySelectorAll(".animate-pulse").length).toBeGreaterThan(0);
        unmount();
      }
    });

    it("renders an unknown waiting count as a dash, not as zero or as all clear", () => {
      withInquiries(
        openInquiries({ items: [], summary: { waitingCount: null, closedNoReplyCount: null }, sources: [] }),
      );
      renderList();

      expect(screen.getByTestId("inquiries-waiting")).toHaveTextContent("—");
      expect(screen.getByTestId("inquiries-waiting")).not.toHaveTextContent("0");
      expect(screen.queryByText("uoattention.openInquiries.none")).not.toBeInTheDocument();
    });

    it("keeps the closed-without-reply list folded until asked", () => {
      withInquiries(openInquiries());
      renderList();

      const toggle = screen.getByRole("button", { name: /uoattention\.openInquiries\.closedNoReply/ });
      expect(toggle).toHaveAttribute("aria-expanded", "false");
      expect(screen.queryByTestId("closed-inquiry")).not.toBeInTheDocument();
      expect(screen.queryByText("closed thread")).not.toBeInTheDocument();

      fireEvent.click(toggle);

      expect(toggle).toHaveAttribute("aria-expanded", "true");
      const closed = screen.getByTestId("closed-inquiry");
      expect(within(closed).getByText("closed thread")).toBeInTheDocument();
      expect(within(closed).getByText("12/18 09:15")).toBeInTheDocument();
      // every row here is closed, so it names its topic instead
      expect(within(closed).getByText("uoattention.openInquiries.topic.delivery")).toBeInTheDocument();
      expect(within(closed).queryByTestId("inquiry-wait")).toBeNull();
    });

    it("lists the shops whose inquiries could not be read", () => {
      withInquiries(
        openInquiries({
          sources: [
            ...openInquiries().sources,
            { platform: "rakuten", shopName: "kurumu", status: "error", lastError: "RMS_API_AUTH_FAILED" },
          ],
        }),
      );
      renderList();

      const line = screen.getByTestId("inquiry-source-problems");
      expect(line).toHaveTextContent("kurumu");
      // a plain reason for staff; the server's code stays in the tooltip for whoever fixes it
      expect(line).toHaveTextContent("uoattention.openInquiries.sourceError.auth");
      expect(line).not.toHaveTextContent("RMS_API_AUTH_FAILED");
      expect(within(line).getByTitle("RMS_API_AUTH_FAILED")).toBeInTheDocument();
    });

    it("names a source that failed for another reason by its status", () => {
      withInquiries(
        openInquiries({
          sources: [
            { platform: "mercari", shopName: "3911", status: "stale", lastError: "MERCARI_TIMEOUT" },
            { platform: "rakuten", shopName: "hagumi", status: "not_ready", lastError: null },
          ],
        }),
      );
      renderList();

      const line = screen.getByTestId("inquiry-source-problems");
      expect(line).toHaveTextContent("uoattention.openInquiries.sourceStatus.stale");
      expect(line).toHaveTextContent("uoattention.openInquiries.sourceStatus.not_ready");
      expect(line).not.toHaveTextContent("uoattention.openInquiries.sourceError.auth");
    });

    it("shows no source problem line when every source is ready", () => {
      withInquiries(openInquiries());
      renderList();

      expect(screen.queryByTestId("inquiry-source-problems")).not.toBeInTheDocument();
    });

    it("re-reads the list when its refresh button is clicked", () => {
      const inquiriesMutate = vi.fn();
      useWidgetAPI.mockImplementation((_widget, endpoint) => ({
        data: endpoint === "inquiries" ? openInquiries() : undefined,
        error: undefined,
        mutate: endpoint === "inquiries" ? inquiriesMutate : vi.fn(),
      }));
      renderList();

      fireEvent.click(screen.getByRole("button", { name: "uoattention.refresh" }));

      expect(inquiriesMutate).toHaveBeenCalledOnce();
    });
  });

  describe("the inquiries in the hero of the main view", () => {
    const summary = () => screen.queryByTestId("inquiry-summary");

    it("says how many wait, how long and in which lane, beside the total and before the shop board", () => {
      withInquiries(openInquiries());
      const { container } = render();

      expect(useWidgetAPI).toHaveBeenCalledWith(service.widget, "inquiries", { refreshInterval: 60000 });
      expect(within(summary()).getByTestId("inquiries-waiting")).toHaveTextContent("3");
      expect(
        [...within(summary()).getByTestId("inquiry-buckets").children].map((el) => [
          el.dataset.bucket,
          el.lastChild.textContent,
        ]),
      ).toEqual([
        ["normal", "2"],
        ["warn", "1"],
        ["critical", "0"],
      ]);
      expect(
        [...within(summary()).getByTestId("inquiry-lane-counts").children].map((el) => [
          el.dataset.topic,
          el.lastChild.textContent,
        ]),
      ).toEqual([
        ["delivery", "2"],
        ["returns", "0"],
        ["product", "1"],
        ["other", "0"],
      ]);
      // the list itself is on its own tab: no lanes, no rows, no customer text here
      expect(screen.queryByTestId("open-inquiries")).not.toBeInTheDocument();
      expect(screen.queryByTestId("inquiry-lane")).not.toBeInTheDocument();
      expect(inquiryRows()).toHaveLength(0);
      expect(screen.queryByText("long wait")).not.toBeInTheDocument();
      expect(container.querySelectorAll("a")).toHaveLength(0);

      expect(screen.getByText("uoattention.byShop").compareDocumentPosition(summary())).toBe(
        Node.DOCUMENT_POSITION_PRECEDING,
      );
      expect(screen.getByText("uoattention.openTotal").compareDocumentPosition(summary())).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
    });

    it("takes the hero's right side: no tiles, and the orders and the reviews a line each under the total", () => {
      const base = snapshot();
      mockData(snapshot({ summary: { ...base.summary, overdueInquiryCount: 2 } }), vi.fn(), undefined, {
        data: openInquiries(),
        error: undefined,
      });
      render();

      expect(screen.queryAllByTestId("kpi-card")).toHaveLength(0);
      // the bar's three parts, each with its count and the note its tile carried; the inquiries
      // are the list's 3, not the snapshot's 1, so the total beside the panel is 0 + 3 + 9
      expect(screen.getByTestId("hero-total")).toHaveTextContent("12");
      expect(within(summary()).getByTestId("inquiries-waiting")).toHaveTextContent("3");
      expect(
        screen
          .getAllByTestId("hero-part")
          .map((el) => [el.dataset.part, el.nextSibling.textContent, el.nextSibling.nextSibling.textContent]),
      ).toEqual([
        ["pending", "0", "uoattention.spreadOverShops"],
        ["inquiry", "3", ""],
        ["reviews", "9", "uoattention.reviewSplit"],
      ]);
      expect(screen.getAllByTestId("hero-part")[2]).toHaveTextContent("uoattention.reviewsRange");

      // overdue is 楽天's own count, from the attention snapshot; the share is counted on the list
      expect(within(summary()).getByTestId("inquiry-overdue")).toHaveTextContent(
        "uoattention.overdue 2 uoattention.unit",
      );
      expect(within(summary()).getByTestId("inquiry-overdue")).toHaveAttribute(
        "title",
        "uoattention.openInquiries.overdueHint",
      );
      expect(within(summary()).getByTestId("inquiry-mercari-share")).toHaveTextContent("uoattention.mercariShare");
      // the waits as one bar, a part for each group that has any
      expect([...within(summary()).getByTestId("lane-split").children].map((el) => el.dataset.bucket)).toEqual([
        "normal",
        "warn",
      ]);
    });

    it("keeps in the total what the snapshot says of a shop the list could not read", () => {
      const [first, second] = snapshot().shops;
      mockData(
        snapshot({ shops: [first, { ...second, shopName: "kurumu", unansweredInquiryCount: 4 }] }),
        vi.fn(),
        undefined,
        {
          data: openInquiries({
            partial: true,
            sources: [
              { platform: "rakuten", shopName: "3911", status: "ready", lastError: null, waitingCount: 3 },
              { platform: "rakuten", shopName: "kurumu", status: "error", lastError: "RMS_API_AUTH_FAILED" },
            ],
          }),
          error: undefined,
        },
      );
      render();

      // the list's 3 and kurumu's 4 from its own front page, then the 9 reviews
      expect(screen.getAllByTestId("hero-part")[1].nextSibling).toHaveTextContent("7");
      expect(screen.getByTestId("hero-total")).toHaveTextContent("16");
      // the panel counts what it can list, and names the shop it could not
      expect(within(summary()).getByTestId("inquiries-waiting")).toHaveTextContent("3");
      expect(within(summary()).getByTestId("inquiry-source-problems")).toHaveTextContent("kurumu");
    });

    it("shows an unknown overdue count as a dash, and no share while no Mercari inquiry waits", () => {
      const base = snapshot();
      const rakutenOnly = openInquiries();
      mockData(snapshot({ summary: { ...base.summary, overdueInquiryCount: null } }), vi.fn(), undefined, {
        data: { ...rakutenOnly, items: rakutenOnly.items.filter((item) => item.platform !== "mercari") },
        error: undefined,
      });
      render();

      expect(within(summary()).getByTestId("inquiry-overdue")).toHaveTextContent(
        "uoattention.overdue — uoattention.unit",
      );
      expect(within(summary()).queryByTestId("inquiry-mercari-share")).not.toBeInTheDocument();
    });

    it("falls back to the three tiles while there is no list to count the inquiries", () => {
      mockData(snapshot(), vi.fn(), undefined, { data: undefined, error: { message: "HTTP Error", status: 404 } });
      render();

      expect(summary()).not.toBeInTheDocument();
      expect(screen.getAllByTestId("kpi-card")).toHaveLength(3);
      expect(screen.getByText("uoattention.inquiries")).toBeInTheDocument();
      expect(screen.queryByTestId("hero-part")).not.toBeInTheDocument();
    });

    it("opens the inquiry tab when the board names it, the way a click on the tab does", () => {
      withInquiries(openInquiries());
      const setActiveTab = vi.fn();
      const withTab = { widget: { ...service.widget, inquiriesTab: "問い合わせ 一覧" } };
      renderWithProviders(
        <TabContext.Provider value={{ activeTab: "", setActiveTab }}>
          <Component service={withTab} />
        </TabContext.Provider>,
        { settings: { hideErrors: false } },
      );

      fireEvent.click(within(summary()).getByRole("button", { name: "uoattention.openInquiries.openList" }));

      const slug = encodeURIComponent("問い合わせ-一覧");
      expect(setActiveTab).toHaveBeenCalledWith(slug);
      expect(window.location.hash).toBe(`#${slug}`);
      window.location.hash = "";
    });

    it("offers no way to a tab the board did not name", () => {
      withInquiries(openInquiries());
      render();

      expect(within(summary()).queryByRole("button")).toBeNull();
    });

    it("says so calmly when nothing is waiting, but never while a shop could not be read", () => {
      const nothing = {
        items: [],
        summary: { ...openInquiries().summary, waitingCount: 0, over12hCount: 0, closedNoReplyCount: 0 },
      };
      withInquiries(openInquiries(nothing));
      const { unmount } = render();
      expect(within(summary()).getByText("uoattention.openInquiries.none")).toBeInTheDocument();
      expect(within(summary()).queryByTestId("inquiry-lane-counts")).not.toBeInTheDocument();
      unmount();

      withInquiries(
        openInquiries({
          ...nothing,
          partial: true,
          sources: [
            { platform: "rakuten", shopName: "3911", status: "ready", lastError: null, waitingCount: 0 },
            { platform: "rakuten", shopName: "kurumu", status: "error", lastError: "RMS_API_AUTH_FAILED" },
          ],
        }),
      );
      render();
      expect(within(summary()).queryByText("uoattention.openInquiries.none")).not.toBeInTheDocument();
      expect(within(summary()).getByTestId("inquiry-source-problems")).toHaveTextContent("kurumu");
    });

    it("drops the inquiries when a re-read fails, instead of showing the last numbers as current", () => {
      mockData(snapshot(), vi.fn(), undefined, { data: openInquiries(), error: new Error("HTTP 502") });
      render();

      expect(summary()).not.toBeInTheDocument();
      expect(screen.getByText("uoattention.title")).toBeInTheDocument();
    });

    it("leaves the inquiries out, and the rest of the widget intact, when the endpoint fails", () => {
      mockData(snapshot(), vi.fn(), undefined, { data: undefined, error: { message: "HTTP Error", status: 404 } });
      render();

      expect(summary()).not.toBeInTheDocument();
      expect(screen.getByText("uoattention.openTotal")).toBeInTheDocument();
      expect(screen.getByText("uoattention.byShop")).toBeInTheDocument();
    });

    it("leaves the inquiries out when the endpoint returns nothing usable", () => {
      for (const data of [undefined, { error: { message: "not found" } }, { ok: false, items: [] }]) {
        withInquiries(data);
        const { unmount } = render();

        expect(summary()).not.toBeInTheDocument();
        unmount();
      }
    });

    it("re-reads the inquiries too when the refresh button is clicked", () => {
      const inquiriesMutate = vi.fn();
      useWidgetAPI.mockImplementation((_widget, endpoint) => {
        if (endpoint === "inquiries") return { data: openInquiries(), error: undefined, mutate: inquiriesMutate };
        return { data: endpoint === "logos" ? undefined : snapshot(), error: undefined, mutate: vi.fn() };
      });
      render();

      fireEvent.click(screen.getByRole("button", { name: "uoattention.refresh" }));

      expect(inquiriesMutate).toHaveBeenCalledOnce();
    });
  });

  describe("the daily report at the head of the list (view: inquiries)", () => {
    // Synthetic only: an invented report, never real customer text (public repo).
    function dailyReport(overrides = {}) {
      return {
        ok: true,
        day: "2026-12-17",
        generatedAtJST: "12/18 07:18",
        threadCount: 12,
        readByAi: 12,
        sources: [
          { platform: "rakuten", shopName: "3911", status: "ready" },
          { platform: "rakuten", shopName: "0406", status: "error" },
        ],
        now: {
          threads: [
            {
              id: "000000-20261217-00000009o",
              platform: "rakuten",
              shop: "3911",
              products: [],
              reasons: ["unanswered"],
              waitingHours: 3,
              action: { ja: "発送日をご案内", zh: "告知发货日" },
            },
          ],
          promisesDue: [],
        },
        promisesLater: [],
        cs: { replyIssues: [], slowReplies: [], typos: [], nameMismatch: [], wrongShop: [] },
        boss: {
          summary: { headline: { ja: "見出しの一文", zh: "标题" }, points: [{ ja: "要点その一", zh: "要点一" }] },
          signalCounts: { stock_delay: 2, cancellation: 1 },
          products: [],
        },
        ...overrides,
      };
    }

    function withReport(report, error = undefined) {
      useWidgetAPI.mockImplementation((_widget, endpoint) => {
        if (endpoint === "inquiries") return { data: openInquiries(), error: undefined, mutate: vi.fn() };
        if (endpoint === "audit") return { data: report, error, mutate: vi.fn() };

        return { data: undefined, error: undefined, mutate: vi.fn() };
      });
    }

    it("reads the newest report slowly, on the list's tab and on the main view", () => {
      withReport(dailyReport());
      renderList();
      expect(useWidgetAPI).toHaveBeenCalledWith(listService.widget, "audit", { refreshInterval: 600000 });

      vi.clearAllMocks();
      mockData(snapshot());
      render();
      expect(useWidgetAPI).toHaveBeenCalledWith(service.widget, "audit", { refreshInterval: 600000 });
    });

    function mainView({ inquiries = { data: openInquiries(), error: undefined }, tab = null } = {}) {
      const snap = snapshot();
      useWidgetAPI.mockImplementation((_widget, endpoint) => {
        if (endpoint === "inquiries") return { ...inquiries, mutate: vi.fn() };
        if (endpoint === "audit") return { data: dailyReport(), error: undefined, mutate: vi.fn() };
        if (endpoint === "logos") return { data: undefined, error: undefined, mutate: vi.fn() };

        return { data: snap, error: undefined, mutate: vi.fn() };
      });
      const setActiveTab = vi.fn();
      const svc = tab ? { widget: { ...service.widget, inquiriesTab: tab } } : service;
      renderWithProviders(
        <TabContext.Provider value={{ activeTab: "", setActiveTab }}>
          <Component service={svc} />
        </TabContext.Provider>,
        { settings: { hideErrors: false } },
      );
      return setActiveTab;
    }

    it("puts the headline and the five figures in a card of their own, under the hero", () => {
      mainView();

      const summary = screen.getByTestId("inquiry-summary");
      const card = screen.getByTestId("inquiry-report-card");
      expect(within(summary).queryByTestId("inquiry-report-card")).not.toBeInTheDocument();
      expect(summary.compareDocumentPosition(card)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      expect(screen.getByText("uoattention.byShop").compareDocumentPosition(card)).toBe(
        Node.DOCUMENT_POSITION_PRECEDING,
      );
      expect(card).toHaveAttribute("data-embedded", "true");
      expect(within(card).getByText("見出しの一文")).toBeInTheDocument();
      expect(within(card).getAllByTestId("report-kpi")).toHaveLength(5);
      expect(within(card).getByText("12/17（木）")).toBeInTheDocument();
      // the hero above already names unread shops; no tab is named here, so there is no way in
      expect(within(card).queryByText(/取得できなかった店舗/)).not.toBeInTheDocument();
      expect(within(card).queryByRole("link")).not.toBeInTheDocument();
      expect(within(card).queryByRole("button")).not.toBeInTheDocument();
      // the points and the way into each part stay on the list's tab and the page
      expect(within(card).queryByText("要点その一")).not.toBeInTheDocument();
      expect(screen.getAllByTestId("inquiry-report-card")).toHaveLength(1);
    });

    it("sums up the business notes in three lines: the owner's sentence, the counts, repeated products", () => {
      const report = dailyReport();
      report.boss.summary.business = { ja: "欠品が最多のため在庫表示を見直します", zh: "缺货最多" };
      report.boss.products = [
        { product: "case-a12", threads: 3, kinds: { stock_delay: 3 }, notes: [] },
        { product: "case-b34", threads: 2, kinds: { defect: 2 }, notes: [] },
      ];
      report.boss.signalCounts = { stock_delay: 5, complaint_risk: 2, sales_opportunity: 1 };
      useWidgetAPI.mockImplementation((_widget, endpoint) => {
        if (endpoint === "inquiries") return { data: openInquiries(), error: undefined, mutate: vi.fn() };
        if (endpoint === "audit") return { data: report, error: undefined, mutate: vi.fn() };
        if (endpoint === "logos") return { data: undefined, error: undefined, mutate: vi.fn() };

        return { data: snapshot(), error: undefined, mutate: vi.fn() };
      });
      render();

      const notes = within(screen.getByTestId("inquiry-report-card")).getByTestId("report-business");
      expect(within(notes).getByText("経営上の留意事項")).toBeInTheDocument();
      expect(within(notes).getByText("欠品が最多のため在庫表示を見直します")).toBeInTheDocument();
      // every kind with its count, most first
      expect(
        [...notes.querySelectorAll("[data-signal]")].map((chip) => [chip.dataset.signal, chip.lastChild.textContent]),
      ).toEqual([
        ["stock_delay", "5"],
        ["complaint_risk", "2"],
        ["sales_opportunity", "1"],
      ]);
      expect(notes).toHaveTextContent("複数回挙がった商品：case-a12 3件・case-b34 2件");
    });

    it("leaves the business notes out of the list's tab, where the full card links to them", () => {
      const report = dailyReport();
      report.boss.summary.business = { ja: "一文", zh: "一句" };
      withReport(report);
      renderList();

      expect(screen.queryByTestId("report-business")).not.toBeInTheDocument();
    });

    it("has a way in on the hero and on the report card: each opens the inquiry tab the board names, at its top", () => {
      // the board scrolls inside #inner_wrapper; the button sits partway down the main view
      const scroller = document.createElement("div");
      scroller.id = "inner_wrapper";
      document.body.appendChild(scroller);
      scroller.scrollTop = 640;
      const setActiveTab = mainView({ tab: "問い合わせ" });

      const summary = screen.getByTestId("inquiry-summary");
      const card = screen.getByTestId("inquiry-report-card");
      expect(within(summary).getAllByRole("button")).toHaveLength(1);
      // the report card keeps a button of its own, named like the hero's
      expect(within(card).getAllByRole("button")).toHaveLength(1);
      expect(screen.queryByRole("link", { name: /日報を開く/ })).not.toBeInTheDocument();
      const slug = encodeURIComponent("問い合わせ");

      fireEvent.click(within(card).getByRole("button", { name: "uoattention.openInquiries.openList" }));
      expect(setActiveTab).toHaveBeenCalledWith(slug);
      expect(window.location.hash).toBe(`#${slug}`);
      expect(scroller.scrollTop).toBe(0);

      window.location.hash = "";
      scroller.scrollTop = 640;
      fireEvent.click(within(summary).getByRole("button", { name: "uoattention.openInquiries.openList" }));
      expect(setActiveTab).toHaveBeenCalledTimes(2);
      expect(window.location.hash).toBe(`#${slug}`);
      expect(scroller.scrollTop).toBe(0);
      window.location.hash = "";
      scroller.remove();
    });

    it("lets the report stand on its own when the list cannot be read", () => {
      mainView({ inquiries: { data: undefined, error: new Error("no list") } });

      expect(screen.queryByTestId("inquiry-summary")).not.toBeInTheDocument();
      const card = screen.getByTestId("inquiry-report-card");
      expect(card).not.toHaveAttribute("data-embedded");
      expect(within(card).getAllByTestId("report-kpi")).toHaveLength(5);
      expect(within(card).getByRole("link", { name: /日報を開く/ })).toHaveAttribute(
        "href",
        "/inquiry-report?day=2026-12-17",
      );
    });

    it("leaves the report out while there is none, and keeps the list", () => {
      const notFound = { message: "HTTP Error", data: '{"ok":false,"error":{"code":"INQUIRY_AUDIT_NOT_READY"}}' };
      withReport({ error: notFound }, notFound);
      renderList();

      expect(screen.queryByTestId("inquiry-report-card")).not.toBeInTheDocument();
      expect(screen.getAllByTestId("inquiry-lane").length).toBeGreaterThan(0);
    });
  });
});
