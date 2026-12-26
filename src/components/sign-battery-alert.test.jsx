// @vitest-environment jsdom

import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { useSWR } = vi.hoisted(() => ({ useSWR: vi.fn() }));

vi.mock("swr", () => ({
  default: useSWR,
}));

import SignBatteryAlert, { formatLastReport, readAcks } from "./sign-battery-alert";

const alertOf = (kind, extra = {}) => ({
  device: "uo-2f-door",
  kind,
  percent: 12,
  lastReportAt: "2026-12-26T05:05:00.000Z",
  since: "2026-12-26T03:00:00.000Z",
  ...extra,
});

const dialog = () => document.body.querySelector("[data-sign-dialog]");

const show = (data) => {
  cleanup();
  useSWR.mockReturnValue({ data });
  render(<SignBatteryAlert />);
  return document.body.querySelector("[data-kind]");
};

describe("components/sign-battery-alert", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    window.localStorage.clear();
    document.documentElement.style.removeProperty("--uosign-alert-height");
  });

  it("asks the homepage again at least once a minute", () => {
    show({ alerts: [] });

    const [key, options] = useSWR.mock.calls[0];
    expect(key).toBe("/api/uosign/status");
    expect(options.refreshInterval).toBeLessThanOrEqual(60 * 1000);
  });

  it("keeps asking while the homepage sits in a background tab, so the tab title can warn", () => {
    show({ alerts: [] });

    expect(useSWR.mock.calls[0][1].refreshWhenHidden).toBe(true);
  });

  it("shows nothing when there is nothing to warn about, or nothing is known", () => {
    for (const data of [undefined, null, {}, { alerts: [] }, { error: "Host validation failed" }]) {
      expect(show(data)).toBeNull();
    }
    expect(show({ alerts: [alertOf("ok")] })).toBeNull();
  });

  it.each(["low", "critical", "empty", "lost"])("shows the %s strip and offers no way to close it", (kind) => {
    const bar = show({ alerts: [alertOf(kind)] });

    expect(bar).not.toBeNull();
    expect(bar.dataset.kind).toBe(kind);
    expect(bar.getAttribute("role")).toBe("alert");
    expect(bar.textContent).toContain(`uosign.${kind}`);
    expect(bar.querySelector("button")).toBeNull();
    expect(document.documentElement.style.getPropertyValue("--uosign-alert-height")).not.toBe("");
  });

  it("low battery is the strip alone, with nothing in the middle of the screen", () => {
    show({ alerts: [alertOf("low")] });

    expect(dialog()).toBeNull();
  });

  it.each(["critical", "empty", "lost"])("%s also asks for a confirmation in the middle of the screen", (kind) => {
    show({ alerts: [alertOf(kind)] });

    expect(dialog()).not.toBeNull();
    expect(dialog().dataset.signDialog).toBe(kind);
    expect(dialog().textContent).toContain(`uosign.dialog.${kind}`);
  });

  it("confirming puts the dialog away on this computer, and the strip stays", () => {
    show({ alerts: [alertOf("critical")] });
    fireEvent.click(dialog().querySelector("button"));

    expect(dialog()).toBeNull();
    expect(document.body.querySelector('[data-kind="critical"]')).not.toBeNull();

    // 重新打开主页：同一轮、同一种警示不再弹
    expect(show({ alerts: [alertOf("critical", { lastReportAt: "2026-12-26T05:06:00.000Z" })] })).not.toBeNull();
    expect(dialog()).toBeNull();
  });

  it("a worse warning, or a new round of battery trouble, asks again", () => {
    show({ alerts: [alertOf("critical")] });
    fireEvent.click(dialog().querySelector("button"));

    show({ alerts: [alertOf("empty")] });
    expect(dialog()).not.toBeNull();
    fireEvent.click(dialog().querySelector("button"));

    show({ alerts: [alertOf("critical", { since: "2026-12-29T01:00:00.000Z" })] });
    expect(dialog()).not.toBeNull();
  });

  it("still not charged four hours after the confirmation: asks once more", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-26T05:10:00.000Z"));

    show({ alerts: [alertOf("empty")] });
    fireEvent.click(dialog().querySelector("button"));
    expect(dialog()).toBeNull();

    act(() => {
      vi.advanceTimersByTime(3 * 60 * 60 * 1000);
    });
    expect(dialog()).toBeNull();

    act(() => {
      vi.advanceTimersByTime(61 * 60 * 1000);
    });
    expect(dialog()).not.toBeNull();
  });

  it("confirmations that cannot be read count as none", () => {
    window.localStorage.setItem("uosign-ack", "{ broken");
    expect(readAcks()).toEqual({});

    window.localStorage.setItem("uosign-ack", JSON.stringify({ old: 1, text: "yes", fresh: Date.now() - 1000 }));
    expect(Object.keys(readAcks())).toEqual(["fresh"]);
  });

  it("only the maybe-out-of-power warning carries the last report time", () => {
    expect(show({ alerts: [alertOf("lost")] }).textContent).toContain("uosign.lastReport");
    expect(show({ alerts: [alertOf("low")] }).textContent).not.toContain("uosign.lastReport");
  });

  it("the first warning in the list is the one shown", () => {
    const bar = show({ alerts: [alertOf("empty"), alertOf("low", { device: "uo-1f-door" })] });

    expect(bar.dataset.kind).toBe("empty");
    expect(document.body.querySelectorAll("[data-kind]")).toHaveLength(1);
  });

  it("writes the last report time in Japan time, with the date once the day has changed", () => {
    const sameDay = new Date("2026-12-26T09:00:00.000Z");
    const nextDay = new Date("2026-12-26T23:30:00.000Z");

    expect(formatLastReport("2026-12-26T05:05:00.000Z", sameDay)).toBe("14:05");
    expect(formatLastReport("2026-12-26T05:05:00.000Z", nextDay)).toBe("12/26 14:05");
    expect(formatLastReport("not a time", sameDay)).toBe("");
  });
});
