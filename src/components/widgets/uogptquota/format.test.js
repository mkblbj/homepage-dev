import { describe, expect, it } from "vitest";

import {
  barWidth,
  formatPercent,
  formatResetTime,
  formatTokens,
  formatUsd,
  leadAccount,
  minutesSince,
  timeLeft,
  toneFor,
} from "./format";

describe("toneFor", () => {
  it("goes blue, orange, red at 70% and 90%", () => {
    expect(toneFor({ usedPercent: 69 })).toBe("ok");
    expect(toneFor({ usedPercent: 70 })).toBe("warn");
    expect(toneFor({ usedPercent: 89.9 })).toBe("warn");
    expect(toneFor({ usedPercent: 90 })).toBe("danger");
    expect(toneFor({ usedPercent: 40, limitReached: true })).toBe("danger");
  });

  it("mutes accounts CPR reports as broken", () => {
    expect(toneFor({ usedPercent: 95, status: "error" })).toBe("muted");
  });
});

describe("number formatting", () => {
  it("uses 万 and 億 in Japanese", () => {
    expect(formatTokens(128400000, "ja")).toBe("1.28億");
    expect(formatTokens(7200000, "ja")).toBe("720万");
    expect(formatTokens(99432528, "ja")).toBe("9940万");
    expect(formatTokens(10772954811, "ja")).toBe("108億");
    expect(formatTokens(null, "ja")).toBe("—");
  });

  it("keeps cents below $1,000 and drops them above", () => {
    expect(formatUsd(186.4, "ja")).toBe("$186.40");
    expect(formatUsd(2941.5, "ja")).toBe("$2,942");
    expect(formatUsd(null, "ja")).toBe("—");
  });

  it("rounds percentages and keeps a sliver of bar", () => {
    expect(formatPercent(57.6)).toBe("58%");
    expect(formatPercent(null)).toBe("—");
    expect(barWidth(0)).toBe("2%");
    expect(barWidth(130)).toBe("100%");
    expect(barWidth(null)).toBe("0%");
  });
});

describe("time formatting", () => {
  it("shows the reset in Tokyo time with the weekday", () => {
    expect(formatResetTime("2026-12-01T22:00:28.000Z", "ja", "Asia/Tokyo")).toBe("12/2(水) 07:00");
    expect(formatResetTime(null, "ja", "Asia/Tokyo")).toBe("—");
  });

  it("splits the time left into days, hours and minutes", () => {
    const now = new Date("2026-11-27T03:00:00Z");
    expect(timeLeft("2026-12-01T22:00:28.000Z", now)).toEqual({ days: 4, hours: 19, minutes: 0 });
    expect(timeLeft("2026-11-27T03:12:00Z", now)).toEqual({ days: 0, hours: 0, minutes: 12 });
    expect(timeLeft("2026-11-27T02:00:00Z", now)).toBeNull();
  });

  it("counts whole minutes since the last update", () => {
    const now = new Date("2026-11-27T03:00:00Z");
    expect(minutesSince("2026-11-27T02:58:30Z", now)).toBe(1);
    expect(minutesSince(null, now)).toBeNull();
  });
});

describe("leadAccount", () => {
  it("picks the account closest to its limit", () => {
    const a = { usedPercent: 23 };
    const b = { usedPercent: 58 };
    expect(leadAccount([a, b])).toBe(b);
    expect(leadAccount([])).toBeNull();
  });
});
