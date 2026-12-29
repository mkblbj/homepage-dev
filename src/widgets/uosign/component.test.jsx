// @vitest-environment jsdom

import { cleanup, render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { useSWR } = vi.hoisted(() => ({ useSWR: vi.fn() }));

vi.mock("swr", () => ({
  default: useSWR,
}));

import Component from "./component";

const sign = (overrides = {}) => ({
  device: "uo-2f-door",
  level: "ok",
  percent: 93,
  state: "awake",
  lastReportAt: "2026-12-29T00:44:00.000Z",
  kind: null,
  quiet: false,
  ...overrides,
});

// 2026-12-29 10:00 日本时间
const NOW = Date.parse("2026-12-29T01:00:00.000Z");
const HOUR = 60 * 60 * 1000;

const historyOf = (points) => ({ data: { now: NOW, days: 7, devices: { "uo-2f-door": points } } });

// answer = 电量接口的回答；history = 走势接口的回答（默认还没回答）
const show = (answer, history = { data: undefined }) => {
  cleanup();
  useSWR.mockImplementation((key) => (key === "/api/uosign/history" ? history : answer));
  const { container } = render(<Component service={{ widget: { type: "uosign" } }} />);
  const rows = [...container.querySelectorAll("[data-sign-row]")];
  return {
    rows,
    trend: container.querySelector("[data-sign-trend]"),
    lines: [...container.querySelectorAll("[data-sign-trend-line]")],
    end: container.querySelector("[data-sign-trend-end]"),
    kinds: rows.map((row) => row.dataset.signRow),
    percent: rows[0]?.querySelector("[data-sign-percent]").textContent,
    fill: rows[0]?.querySelector("[data-sign-fill]"),
    state: rows[0]?.querySelector("[data-sign-state]")?.textContent ?? null,
    time: rows[0]?.querySelector("[data-sign-time]")?.textContent ?? null,
  };
};

describe("widgets/uosign/component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reads the same answer as the warning strip, at least once a minute", () => {
    show({ data: { devices: [sign()] } });

    const [key, options] = useSWR.mock.calls.find(([url]) => url === "/api/uosign/status");
    expect(key).toBe("/api/uosign/status");
    expect(options.refreshInterval).toBeLessThanOrEqual(60 * 1000);
  });

  it("asks for the trend separately and less often", () => {
    show({ data: { devices: [sign()] } });

    const [, options] = useSWR.mock.calls.find(([url]) => url === "/api/uosign/history");
    expect(options.refreshInterval).toBeGreaterThan(60 * 1000);
    expect(options.refreshInterval).toBeLessThanOrEqual(10 * 60 * 1000);
  });

  it("draws the last seven days next to the battery, ending in a dot at the latest figure", () => {
    const heard = new Date(NOW - 60 * 1000).toISOString();
    const card = show(
      { data: { devices: [sign({ percent: 88, lastReportAt: heard })] } },
      historyOf([
        [NOW - 5 * HOUR, 95],
        [NOW - 2 * HOUR, 90],
      ]),
    );

    expect(card.trend).not.toBeNull();
    expect(card.trend.getAttribute("role")).toBe("img");
    expect(card.trend.getAttribute("aria-label")).toBe("uosign.widget.trend");
    expect(card.lines).toHaveLength(1);
    // 两个记下来的点，再接到卡片上此刻的 88%
    expect(card.lines[0].getAttribute("d").split("L")).toHaveLength(3);
    expect(card.end.style.left).toBe("91.7%");
    expect(card.trend.textContent).toMatch(/Tue$/);
  });

  it("breaks the line where the sign was not heard for more than a night", () => {
    const card = show(
      { data: { devices: [sign({ lastReportAt: new Date(NOW).toISOString() })] } },
      historyOf([
        [NOW - 80 * HOUR, 60],
        [NOW - 79 * HOUR, 59],
        [NOW - HOUR, 95],
      ]),
    );

    expect(card.lines).toHaveLength(2);
  });

  it("shows the card without a trend when the trend cannot be read", () => {
    for (const history of [
      { data: undefined },
      { data: { now: NOW, days: 7, devices: null } },
      { data: { error: "Host validation failed" } },
      { data: { devices: { "uo-2f-door": [] } } },
      { data: historyOf([[NOW, 93]]).data, error: new Error("network") },
    ]) {
      const card = show({ data: { devices: [sign()] } }, history);
      expect(card.trend).toBeNull();
      expect(card.percent).toBe("93");
      expect(card.state).toBe("uosign.widget.state.awake");
    }
  });

  it("draws no trend when it does not know which sign it is showing", () => {
    const history = historyOf([[NOW - HOUR, 93]]);

    expect(show({ data: { alerts: [], devices: null } }, history).trend).toBeNull();
    expect(show({ data: { alerts: [], devices: [] } }, history).trend).toBeNull();
    expect(show({ data: undefined }, history).trend).toBeNull();
  });

  it("keeps an empty grid for a sign with nothing recorded yet", () => {
    const card = show({ data: { devices: [sign({ level: "none", percent: null })] } }, historyOf(undefined));

    expect(card.trend).not.toBeNull();
    expect(card.lines).toHaveLength(0);
    expect(card.end).toBeNull();
  });

  it("shows the battery of a healthy sign without a line about the time", () => {
    const card = show({ data: { devices: [sign()] } });

    expect(card.kinds).toEqual(["awake"]);
    expect(card.percent).toBe("93");
    expect(card.fill.dataset.percent).toBe("93");
    expect(card.fill.style.width).toBe("93%");
    expect(card.state).toBe("uosign.widget.state.awake");
    expect(card.time).toBeNull();
  });

  it.each([
    ["low", { kind: "low", level: "low", percent: 18 }],
    ["critical", { kind: "critical", level: "critical", percent: 7 }],
    ["empty", { kind: "empty", level: "empty", percent: 1, state: "empty_sleep" }],
    ["lost", { kind: "lost", level: "low", percent: 18, quiet: true }],
    ["quiet", { quiet: true }],
    ["nightSleep", { state: "night_sleep" }],
    ["manualSleep", { state: "manual_sleep" }],
    ["none", { level: "none", percent: null }],
  ])("names the %s state", (key, overrides) => {
    const card = show({ data: { devices: [sign(overrides)] } });

    expect(card.kinds).toEqual([key]);
    expect(card.state).toBe(`uosign.widget.state.${key}`);
  });

  it("writes when a sleeping or silent sign was last heard", () => {
    expect(show({ data: { devices: [sign({ state: "night_sleep" })] } }).time).toBe("uosign.lastReport");
    expect(show({ data: { devices: [sign({ quiet: true })] } }).time).toBe("uosign.lastReport");
  });

  it("dims a figure that is only the last one heard", () => {
    const silent = show({ data: { devices: [sign({ quiet: true })] } });
    expect(silent.percent).toBe("93");
    expect(silent.fill.className).toContain("opacity-40");

    expect(show({ data: { devices: [sign()] } }).fill.className).not.toContain("opacity-40");
  });

  it("keeps a sliver visible when almost nothing is left, and draws nothing at zero", () => {
    const nearlyEmpty = show({ data: { devices: [sign({ kind: "critical", level: "critical", percent: 2 })] } });
    expect(nearlyEmpty.percent).toBe("2");
    expect(parseFloat(nearlyEmpty.fill.style.width)).toBeGreaterThan(2);

    expect(show({ data: { devices: [sign({ kind: "empty", level: "empty", percent: 0 })] } }).fill.style.width).toBe(
      "0%",
    );
  });

  it("shows a dash, never a healthy battery, when the state is unknown", () => {
    for (const answer of [
      { data: { alerts: [], devices: null } },
      { data: { error: "Host validation failed" } },
      { data: null },
      { data: { devices: [sign()] }, error: new Error("network") },
    ]) {
      const card = show(answer);
      expect(card.kinds).toEqual(["unavailable"]);
      expect(card.percent).toBe("—");
      expect(card.fill.style.width).toBe("0%");
    }
  });

  it("claims nothing before the first answer", () => {
    const card = show({ data: undefined });

    expect(card.kinds).toEqual(["loading"]);
    expect(card.percent).toBe("—");
    expect(card.state).toBeNull();
  });

  it("says so when no sign has reported yet", () => {
    const card = show({ data: { alerts: [], devices: [] } });

    expect(card.kinds).toEqual(["never"]);
    expect(card.percent).toBe("—");
    expect(card.state).toBe("uosign.widget.state.never");
  });

  it("gives each sign its own named row when there are several", () => {
    const card = show({ data: { devices: [sign({ device: "uo-1f-door" }), sign({ kind: "low", level: "low" })] } });

    expect(card.kinds).toEqual(["awake", "low"]);
    expect(card.rows[0].textContent).toContain("uo-1f-door");
    expect(card.rows[1].textContent).toContain("uo-2f-door");
  });

  it("does not print the device id when there is only one sign", () => {
    const card = show({ data: { devices: [sign()] } });

    expect(card.rows[0].textContent).not.toContain("uo-2f-door");
  });
});
