// @vitest-environment jsdom

import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GUIDE_CONTENT } from "./guide";
import { GUIDE_IMAGES } from "./images.mjs";
import { SHELL } from "./content-shell.mjs";
import { PLATFORM_IDS, PLATFORM_SECTIONS } from "./platforms.mjs";

const { router } = vi.hoisted(() => ({
  router: { pathname: "/guide/product-images/[[...platform]]", query: {}, replace: vi.fn() },
}));

const { settings } = vi.hoisted(() => ({ settings: { title: "Demo Board" } }));

vi.mock("next/router", () => ({ useRouter: () => router }));
vi.mock("utils/config/config", () => ({ getSettings: () => settings }));
vi.mock("next/head", () => ({ default: () => null }));

import ProductImageGuidePage, { getServerSideProps } from "pages/guide/product-images/[[...platform]]";
import { getServerSideProps as oldAddress } from "pages/guide/rakuten-image";

const kinds = (items) => items.map((item) => item.kind);

function rakutenImages(content) {
  return [
    ...content.text.examples.map((e) => e.image),
    ...content.border.cases.map((c) => c.image),
    content.bg.figure.image,
    content.bg.warn.image,
  ];
}

describe("product image guide content", () => {
  it("has every section of every tab, with a title and a navigation label, in both languages", () => {
    for (const platform of PLATFORM_IDS) {
      for (const lang of ["zh", "ja"]) {
        const content = GUIDE_CONTENT[platform][lang];
        for (const id of PLATFORM_SECTIONS[platform]) {
          expect(content[id]?.title, `${platform}/${lang}/${id}`).toBeTruthy();
          expect(content[id]?.nav, `${platform}/${lang}/${id}`).toBeTruthy();
        }
        expect(content.officialLinks.length, `${platform}/${lang}`).toBeGreaterThan(0);
        expect(content.footer.note, `${platform}/${lang}`).toBeTruthy();
      }
    }
  });

  it("gives the Rakuten tab the same judgements in both languages", () => {
    const { zh, ja } = GUIDE_CONTENT.rakuten;
    expect(kinds(ja.result.rows)).toEqual(kinds(zh.result.rows));
    expect(ja.symbols.rows.map((r) => [r.marks, r.verdict])).toEqual(zh.symbols.rows.map((r) => [r.marks, r.verdict]));
    expect(kinds(ja.border.boundary)).toEqual(kinds(zh.border.boundary));
    expect(kinds(ja.bg.figure.rows)).toEqual(kinds(zh.bg.figure.rows));
    expect(rakutenImages(ja)).toEqual(rakutenImages(zh));
  });

  it("uses every official Rakuten example image exactly once per language", () => {
    for (const content of Object.values(GUIDE_CONTENT.rakuten)) {
      expect([...rakutenImages(content)].sort()).toEqual([...GUIDE_IMAGES].sort());
    }
  });

  it("gives the Amazon tab the same rules, marks and requirements in both languages", () => {
    const { zh, ja } = GUIDE_CONTENT.amazon;
    expect(kinds(ja.submit.fails)).toEqual(kinds(zh.submit.fails));
    expect(ja.ai.no).toHaveLength(zh.ai.no.length);
    expect(ja.variants.rows.map((r) => r.id)).toEqual(zh.variants.rows.map((r) => r.id));
    expect(kinds(ja.specs.scale.segments)).toEqual(kinds(zh.specs.scale.segments));
    expect(ja.specs.rows.map((r) => [r.need, Boolean(r.example)])).toEqual(
      zh.specs.rows.map((r) => [r.need, Boolean(r.example)]),
    );
    expect(ja["main-image"].frames).toHaveLength(zh["main-image"].frames.length);
    expect(ja["main-image"].groups.map((g) => kinds(g.items))).toEqual(
      zh["main-image"].groups.map((g) => kinds(g.items)),
    );
    expect(kinds(ja["all-images"].items)).toEqual(kinds(zh["all-images"].items));
  });

  it("keeps the overview's comparison aligned across languages", () => {
    const { zh, ja } = GUIDE_CONTENT.overview;
    expect(ja.both.items).toHaveLength(zh.both.items.length);
    expect(ja.compare.rows.map((r) => [Boolean(r.rakutenMuted), Boolean(r.amazonMuted)])).toEqual(
      zh.compare.rows.map((r) => [Boolean(r.rakutenMuted), Boolean(r.amazonMuted)]),
    );
    expect(ja.platforms.cards.map((c) => c.id)).toEqual(["rakuten", "amazon"]);
    expect(zh.platforms.cards.map((c) => c.id)).toEqual(["rakuten", "amazon"]);
  });
});

describe("pages/guide/product-images", () => {
  beforeEach(() => {
    router.query = {};
    router.replace.mockClear();
    window.history.pushState({}, "", "/guide/product-images");
    document.cookie = "guide_lang=; Path=/guide; Max-Age=0";
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const props = (platform, query = {}, headers = {}) =>
    getServerSideProps({ params: platform ? { platform } : {}, query, req: { headers } });

  it("serves the overview at the bare address and each marketplace at its own path", async () => {
    await expect(props(undefined)).resolves.toEqual({
      props: { platform: "overview", initialLang: "zh", siteTitle: "Demo Board" },
    });
    await expect(props(["amazon"], { lang: "ja" })).resolves.toEqual({
      props: { platform: "amazon", initialLang: "ja", siteTitle: "Demo Board" },
    });
    await expect(props(["rakuten"], {}, { cookie: "guide_lang=ja" })).resolves.toEqual({
      props: { platform: "rakuten", initialLang: "ja", siteTitle: "Demo Board" },
    });
    await expect(props(["yahoo"])).resolves.toEqual({ notFound: true });
    await expect(props(["overview"])).resolves.toEqual({ notFound: true });
  });

  it("names the dashboard by its configured title, and carries no company name of its own", async () => {
    settings.title = "  ";
    await expect(props(undefined)).resolves.toEqual({
      props: { platform: "overview", initialLang: "zh", siteTitle: null },
    });
    settings.title = "Demo Board";

    const { unmount } = render(<ProductImageGuidePage platform="overview" initialLang="zh" siteTitle="Demo Board" />);
    expect(screen.getByRole("link", { name: "Demo Board" }).getAttribute("href")).toBe("/");
    unmount();
    render(<ProductImageGuidePage platform="overview" initialLang="ja" siteTitle={null} />);
    expect(screen.getByRole("link", { name: SHELL.ja.back }).getAttribute("href")).toBe("/");

    for (const lang of ["zh", "ja"]) {
      for (const text of [SHELL[lang].back, SHELL[lang].eyebrow]) expect(text).not.toMatch(/UO/);
    }
  });

  it("sends the old Rakuten address to the Rakuten tab, keeping a known language", async () => {
    const to = async (query) => (await oldAddress({ query })).redirect;
    await expect(to({})).resolves.toEqual({ destination: "/guide/product-images/rakuten", permanent: false });
    await expect(to({ lang: "ja" })).resolves.toEqual({
      destination: "/guide/product-images/rakuten?lang=ja",
      permanent: false,
    });
    await expect(to({ lang: "<x>" })).resolves.toEqual({
      destination: "/guide/product-images/rakuten",
      permanent: false,
    });
  });

  it.each(PLATFORM_IDS)("renders the %s tab with its sections and a matching side navigation", (platform) => {
    const { container } = render(<ProductImageGuidePage platform={platform} initialLang="zh" />);

    expect(screen.getByRole("heading", { level: 1, name: "电商商品图片指南" })).toBeInTheDocument();
    const tabs = within(screen.getByRole("navigation", { name: "平台" })).getAllByRole("link");
    expect(tabs.map((a) => a.getAttribute("href"))).toEqual([
      "/guide/product-images",
      "/guide/product-images/rakuten",
      "/guide/product-images/amazon",
    ]);
    expect(tabs.filter((a) => a.getAttribute("aria-current") === "page")).toHaveLength(1);
    expect(tabs[PLATFORM_IDS.indexOf(platform)]).toHaveAttribute("aria-current", "page");

    const nav = screen.getByRole("navigation", { name: "目录" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual(PLATFORM_SECTIONS[platform].map((id) => `#${id}`));
    for (const id of PLATFORM_SECTIONS[platform]) {
      expect(container.querySelector(`section#${CSS.escape(id)}`), id).not.toBeNull();
    }
  });

  it("loads the Rakuten example images through the local image route, each with a description", () => {
    render(<ProductImageGuidePage platform="rakuten" initialLang="zh" />);
    const images = screen.getAllByRole("img");
    expect(images).toHaveLength(GUIDE_IMAGES.length);
    for (const image of images) {
      expect(image.getAttribute("src")).toMatch(/^\/api\/guide\/rakuten-image\/10_128_0\d\.jpg$/);
      expect(image.getAttribute("alt")).toBeTruthy();
    }
  });

  it("shows each marketplace's mark before its name on the tabs, the comparison and the cards", () => {
    render(<ProductImageGuidePage platform="overview" initialLang="zh" />);
    const marks = (element) => element.querySelectorAll("svg path").length;
    const tabs = within(screen.getByRole("navigation", { name: "平台" })).getAllByRole("link");
    expect(tabs.map(marks)).toEqual([0, 1, 1]);
    const head = within(document.getElementById("compare")).getAllByRole("columnheader");
    expect(head.map(marks)).toEqual([0, 1, 1]);
    expect(within(document.getElementById("platforms")).getAllByRole("link").map(marks)).toEqual([1, 1]);
    for (const tab of tabs) expect(tab.querySelector("svg")?.getAttribute("aria-hidden") ?? "true").toBe("true");
  });

  it("puts the marketplace's mark before its own intro title", () => {
    const { container } = render(<ProductImageGuidePage platform="amazon" initialLang="ja" />);
    const title = container.querySelector("main > div p");
    expect(title.textContent).toBe("Amazon：商品画像");
    expect(title.querySelector("svg")).not.toBeNull();
  });

  it("links the overview's marketplace cards to their tabs", () => {
    render(<ProductImageGuidePage platform="overview" initialLang="zh" />);
    const section = document.getElementById("platforms");
    expect(
      within(section)
        .getAllByRole("link")
        .map((a) => a.getAttribute("href")),
    ).toEqual(["/guide/product-images/rakuten", "/guide/product-images/amazon"]);
  });

  it("marks the section being read in the navigation as the page scrolls", async () => {
    // jsdom has no layout: place the sections 1000px apart and scroll by moving them up.
    let scrolled = 0;
    const ids = PLATFORM_SECTIONS.amazon;
    vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(20000);
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function rect() {
      const index = ids.indexOf(this.id);
      const top = index < 0 ? 0 : 400 + index * 1000 - scrolled;
      return { top, bottom: top + 900, left: 0, right: 0, width: 0, height: 900, x: 0, y: top };
    });

    render(<ProductImageGuidePage platform="amazon" initialLang="zh" />);
    const nav = screen.getByRole("navigation", { name: "目录" });
    const current = () =>
      within(nav)
        .getAllByRole("link")
        .filter((a) => a.getAttribute("aria-current"))
        .map((a) => a.getAttribute("href"));

    expect(current()).toEqual(["#submit"]);

    scrolled = 3400;
    act(() => {
      window.dispatchEvent(new Event("scroll"));
    });
    await waitFor(() => expect(current()).toEqual(["#specs"]));
  });

  it("switches language in place and remembers the choice", () => {
    render(<ProductImageGuidePage platform="amazon" initialLang="zh" />);

    fireEvent.click(screen.getByRole("button", { name: "日本語" }));

    expect(screen.getByRole("heading", { level: 1, name: "EC商品画像ガイド" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "目次" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "日本語" })).toHaveAttribute("aria-pressed", "true");
    expect(document.cookie).toContain("guide_lang=ja");
    expect(document.documentElement.lang).toBe("ja");
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("keeps a shared ?lang= address in step with the switch, and its tab links in that language", () => {
    router.query = { platform: ["amazon"], lang: "ja" };
    render(<ProductImageGuidePage platform="amazon" initialLang="ja" />);
    const tabHrefs = () =>
      within(screen.getByRole("navigation", { name: "モール" }))
        .getAllByRole("link")
        .map((a) => a.getAttribute("href"));
    expect(tabHrefs()[1]).toBe("/guide/product-images/rakuten?lang=ja");

    fireEvent.click(screen.getByRole("button", { name: "中文" }));

    expect(router.replace).toHaveBeenCalledWith(
      { pathname: "/guide/product-images/[[...platform]]", query: { platform: ["amazon"], lang: "zh" } },
      undefined,
      { shallow: true, scroll: false },
    );
    expect(
      within(screen.getByRole("navigation", { name: "平台" }))
        .getAllByRole("link")
        .map((a) => a.getAttribute("href"))[1],
    ).toBe("/guide/product-images/rakuten?lang=zh");
  });
});
