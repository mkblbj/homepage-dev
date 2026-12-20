// @vitest-environment jsdom

import { fireEvent, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "test-utils/render-with-providers";

const { useSWR } = vi.hoisted(() => ({ useSWR: vi.fn() }));

vi.mock("swr", () => ({ default: useSWR }));

import UoGptQuota from "./uogptquota";

const mutate = vi.fn();

function summary(overrides = {}) {
  return {
    updatedAt: "2026-11-27T03:00:00.000Z",
    accounts: [
      {
        name: "メイン",
        plan: "Pro Lite",
        usedPercent: 58,
        limitReached: false,
        resetAt: "2026-12-01T22:00:28.000Z",
        status: "ok",
      },
      { name: null, plan: "Plus", usedPercent: 93, limitReached: false, resetAt: null, status: "ok" },
    ],
    week: {
      totalTokens: 128400000,
      inputTokens: 121000000,
      cachedInputTokens: 109000000,
      outputTokens: 7200000,
      costUsd: 186.4,
      forecastTokens: 210000000,
      forecastUsd: 305,
    },
    total: { tokens: 2160000000, costUsd: 2941, costSince: "2026-10-27T15:00:00Z" },
    ...overrides,
  };
}

function renderCard({ data = summary(), error, options = {} } = {}) {
  useSWR.mockReturnValue({ data, error, isValidating: false, mutate });
  return renderWithProviders(<UoGptQuota options={{ index: 3, ...options }} />);
}

const strip = (container) => container.querySelector(".uogptquota-strip");
const pill = (container) => container.querySelector(".uogptquota-pill");

describe("components/widgets/uogptquota", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("asks its own API route for the configured widget, with a fetcher that keeps old data on errors", async () => {
    renderCard({ options: { refreshInterval: 30000 } });

    const [key, fetcher, config] = useSWR.mock.calls[0];
    expect(key).toBe("/api/widgets/uogptquota?index=3");
    expect(config).toEqual({ refreshInterval: 30000 });

    global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 502 });
    await expect(fetcher(key)).rejects.toThrow("502");
  });

  it("shows one row per account with its percentage, and the week and total figures", () => {
    const { container } = renderCard();
    const card = strip(container);

    expect(within(card).getByText("メイン")).toBeInTheDocument();
    expect(within(card).getByText("uogptquota.account")).toBeInTheDocument();
    expect(within(card).getByText("58%")).toBeInTheDocument();
    expect(within(card).getByText("93%")).toBeInTheDocument();
    expect(within(card).getByText("128M")).toBeInTheDocument();
    expect(within(card).getByText("$186.40")).toBeInTheDocument();
    expect(within(card).getByText("2.16B")).toBeInTheDocument();
    expect(within(card).getByText("$2,941")).toBeInTheDocument();
  });

  it("colours bars by how much of the week is used", () => {
    const { container } = renderCard();
    const bars = strip(container).querySelectorAll(".rounded-full > span");
    expect(bars[0].className).toContain("bg-blue-400");
    expect(bars[0].style.width).toBe("58%");
    expect(bars[1].className).toContain("bg-rose-500");
  });

  it("writes 上限 for an exhausted account", () => {
    const data = summary({
      accounts: [{ name: "A", plan: null, usedPercent: 100, limitReached: true, resetAt: null, status: "ok" }],
    });
    const { container } = renderCard({ data });
    expect(within(strip(container)).getByText("uogptquota.limit")).toBeInTheDocument();
    expect(within(strip(container)).getByText("uogptquota.recoversAt")).toBeInTheDocument();
  });

  it("tags an account that CPR has switched off", () => {
    const data = summary({
      accounts: [{ ...summary().accounts[0], name: "0406", paused: true }],
    });
    const { container } = renderCard({ data });
    expect(within(strip(container)).getByLabelText("uogptquota.paused")).toBeInTheDocument();

    fireEvent.click(strip(container));
    const panel = screen.getByRole("region", { name: "uogptquota.detailTitle" });
    expect(within(panel).getByText("uogptquota.paused")).toBeInTheDocument();
  });

  it("keeps the last numbers but greys them out when CPR is unreachable", () => {
    const { container } = renderCard({ error: new Error("502") });
    const card = strip(container);

    expect(within(card).getByText("uogptquota.stale")).toBeInTheDocument();
    expect(within(card).getByText("58%")).toBeInTheDocument();
    for (const bar of card.querySelectorAll(".rounded-full > span")) {
      expect(bar.className).toContain("bg-theme-400");
    }
  });

  it("says it cannot reach CPR when there is nothing to show yet", () => {
    const { container } = renderCard({ data: null, error: new Error("502") });
    expect(within(strip(container)).getByText("uogptquota.unavailable")).toBeInTheDocument();
    expect(within(pill(container)).getByText("uogptquota.unavailable")).toBeInTheDocument();
  });

  it("puts the account closest to its limit in the narrow-screen pill", () => {
    const { container } = renderCard();
    expect(within(pill(container)).getByText("93%")).toBeInTheDocument();
    expect(within(pill(container)).queryByText("58%")).not.toBeInTheDocument();
  });

  it("opens the detail panel on click and closes it with Escape", () => {
    const { container } = renderCard({ options: { href: "http://cpr.example/" } });
    const toggle = strip(container);

    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    const panel = screen.getByRole("region", { name: "uogptquota.detailTitle" });
    expect(within(panel).getByText("Pro Lite")).toBeInTheDocument();
    expect(panel).toHaveTextContent("uogptquota.forecast");
    expect(panel).toHaveTextContent("uogptquota.forecastTokens");
    expect(within(panel).getByText("uogptquota.totalCostSince")).toBeInTheDocument();
    // no way into CPR from the homepage, even when an older config still sets href
    expect(within(panel).queryByRole("link")).not.toBeInTheDocument();

    fireEvent.click(within(panel).getByRole("button", { name: "uogptquota.refresh" }));
    expect(mutate).toHaveBeenCalled();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("region", { name: "uogptquota.detailTitle" })).not.toBeInTheDocument();
  });

  it("closes the panel on a click outside", () => {
    const { container } = renderCard();
    fireEvent.click(strip(container));
    expect(screen.getByRole("region", { name: "uogptquota.detailTitle" })).toBeInTheDocument();

    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("region", { name: "uogptquota.detailTitle" })).not.toBeInTheDocument();
  });

  it("explains a missing forecast", () => {
    const data = summary({ week: { ...summary().week, forecastTokens: null, forecastUsd: null } });
    const { container } = renderCard({ data });
    fireEvent.click(strip(container));

    const panel = screen.getByRole("region", { name: "uogptquota.detailTitle" });
    expect(within(panel).getByText("uogptquota.forecastNone")).toBeInTheDocument();
  });
});
