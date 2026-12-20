import { describe, expect, it } from "vitest";

import {
  buildQuotaSummary,
  matchesAccountFilter,
  parseCprDisplayTime,
  pickWeeklyWindow,
  safeAccountName,
  selectAccounts,
  usdFromCosts,
} from "./quota-model";

const weeklyWindow = {
  accountWide: true,
  key: "codex:604800s",
  windowSeconds: 604800,
  usedPercent: 58,
  limitReached: false,
  resetAtDisplay: "2026-12-02 07:00:28",
};

function account(overrides = {}) {
  return {
    id: "acct_1",
    name: "メイン",
    email: "someone@example.com",
    accountId: "upstream-account",
    userId: "upstream-user",
    enabled: true,
    status: "normal",
    planTypeDisplay: "Pro Lite",
    quota: { windows: [weeklyWindow] },
    usage: {
      windowKind: "weekly",
      totalTokens: 1000,
      inputTokens: 900,
      cachedInputTokens: 700,
      outputTokens: 100,
      costs: [{ currency: "USD", estimatedAmount: "1.25", estimatedAmountDisplay: "$1.25" }],
    },
    ...overrides,
  };
}

describe("parseCprDisplayTime", () => {
  it("reads CPR's display time as Tokyo time", () => {
    expect(parseCprDisplayTime("2026-12-02 07:00:28")).toBe("2026-12-01T22:00:28.000Z");
  });

  it("returns null for placeholders and junk", () => {
    expect(parseCprDisplayTime("—")).toBeNull();
    expect(parseCprDisplayTime(undefined)).toBeNull();
    expect(parseCprDisplayTime("2026-12-02T07:00:28Z")).toBeNull();
  });
});

describe("pickWeeklyWindow", () => {
  it("prefers the account-wide seven-day window over the five-hour one", () => {
    const fiveHour = { accountWide: true, windowSeconds: 18000, usedPercent: 90 };
    const modelBucket = { accountWide: false, windowSeconds: 604800, usedPercent: 10 };
    expect(pickWeeklyWindow([fiveHour, modelBucket, weeklyWindow])).toBe(weeklyWindow);
  });

  it("falls back to the longest account-wide window", () => {
    const monthly = { accountWide: true, windowSeconds: 2592000 };
    const fiveHour = { accountWide: true, windowSeconds: 18000 };
    expect(pickWeeklyWindow([fiveHour, monthly])).toBe(monthly);
  });

  it("returns null without account-wide windows", () => {
    expect(pickWeeklyWindow([{ accountWide: false, windowSeconds: 604800 }])).toBeNull();
    expect(pickWeeklyWindow(undefined)).toBeNull();
  });
});

describe("safeAccountName", () => {
  it("keeps plain names and hides email-looking ones", () => {
    expect(safeAccountName("  メイン ")).toBe("メイン");
    expect(safeAccountName("someone@example.com")).toBeNull();
    expect(safeAccountName("")).toBeNull();
    expect(safeAccountName(null)).toBeNull();
  });
});

describe("matchesAccountFilter", () => {
  const named = account({ name: "0406", email: "someone0406@example.com" });

  it("lets every account through without a filter", () => {
    expect(matchesAccountFilter(named, undefined)).toBe(true);
    expect(matchesAccountFilter(named, [])).toBe(true);
  });

  it("matches the CPR account name or part of the login email", () => {
    expect(matchesAccountFilter(named, ["0406"])).toBe(true);
    expect(matchesAccountFilter(account({ name: "メイン" }), ["メイン"])).toBe(true);
    expect(matchesAccountFilter(account({ name: "" }), ["someone@example"])).toBe(true);
    expect(matchesAccountFilter(named, ["0407"])).toBe(false);
  });

  it("accepts a single value and ignores case and spaces", () => {
    expect(matchesAccountFilter(account({ name: "Main" }), " main ")).toBe(true);
  });
});

describe("selectAccounts", () => {
  it("keeps active quota accounts that match the filter", () => {
    const main = account({ id: "a", name: "0406" });
    const other = account({ id: "b", name: "", email: "x@example.com" });
    const apiKey = account({ id: "c", name: "0406 key", capabilities: { quota: false } });
    expect(selectAccounts([main, other, apiKey], ["0406"]).map((a) => a.id)).toEqual(["a"]);
    expect(selectAccounts([main, other, apiKey]).map((a) => a.id)).toEqual(["a", "b"]);
  });

  it("keeps an account switched off in CPR when the filter names it, and only then", () => {
    const paused = account({ id: "a", name: "0406", enabled: false, status: "disabled" });
    const live = account({ id: "b", name: "uotemu" });
    expect(selectAccounts([paused, live], ["0406", "uotemu"]).map((a) => a.id)).toEqual(["a", "b"]);
    expect(selectAccounts([paused, live]).map((a) => a.id)).toEqual(["b"]);
  });
});

describe("usdFromCosts", () => {
  it("adds USD amounts only", () => {
    expect(
      usdFromCosts([
        { currency: "USD", estimatedAmount: "1.5" },
        { currency: "CNY", estimatedAmount: "10" },
        { currency: "USD", estimatedAmount: "0.25" },
      ]),
    ).toBe(1.75);
    expect(usdFromCosts([])).toBeNull();
  });
});

describe("buildQuotaSummary", () => {
  const now = new Date("2026-11-27T03:00:00Z");

  it("never passes account identity to the browser", () => {
    const summary = buildQuotaSummary({ accounts: [account()], now });
    const json = JSON.stringify(summary);
    expect(json).not.toContain("someone@example.com");
    expect(json).not.toContain("acct_1");
    expect(json).not.toContain("upstream-account");
    expect(json).not.toContain("upstream-user");
    expect(summary.accounts).toEqual([
      {
        name: "メイン",
        plan: "Pro Lite",
        usedPercent: 58,
        limitReached: false,
        resetAt: "2026-12-01T22:00:28.000Z",
        status: "ok",
        paused: false,
      },
    ]);
  });

  it("marks a named account that CPR has switched off, and still counts its week", () => {
    const paused = account({ name: "0406", enabled: false, status: "disabled" });
    const summary = buildQuotaSummary({ accounts: [paused], accountFilter: ["0406"], now });
    expect(summary.accounts).toHaveLength(1);
    expect(summary.accounts[0]).toMatchObject({ name: "0406", paused: true, usedPercent: 58 });
    expect(summary.week.totalTokens).toBe(1000);
  });

  it("sums this week's tokens and cost across accounts and skips disabled ones", () => {
    const second = account({
      id: "acct_2",
      usage: {
        windowKind: "weekly",
        totalTokens: 500,
        inputTokens: 450,
        cachedInputTokens: 300,
        outputTokens: 50,
        costs: [],
      },
    });
    const disabled = account({ id: "acct_3", enabled: false });
    const summary = buildQuotaSummary({ accounts: [account(), second, disabled], now });

    expect(summary.accounts).toHaveLength(2);
    expect(summary.week).toMatchObject({
      totalTokens: 1500,
      inputTokens: 1350,
      cachedInputTokens: 1000,
      outputTokens: 150,
      costUsd: 1.25,
    });
  });

  it("leaves out API-key accounts, whose usage counts since they were added", () => {
    const apiKey = account({
      id: "acct_key",
      name: "zu",
      authenticationKind: "api_key",
      planTypeDisplay: "未知套餐",
      capabilities: { quota: false, profile: false },
      quota: { windows: [] },
      usage: { windowKind: "general", totalTokens: 7534074, costs: [] },
    });
    const forecasts = { acct_1: { forecasts: [{ period: "weekly", estimatedTokens: 4000, estimatedUsd: 5 }] } };
    const summary = buildQuotaSummary({ accounts: [account(), apiKey], forecasts, now });

    expect(summary.accounts).toHaveLength(1);
    expect(summary.week.totalTokens).toBe(1000);
    expect(summary.week.forecastTokens).toBe(4000);
  });

  it("adds only usage CPR counted over the weekly window", () => {
    const fiveHourOnly = account({
      id: "acct_2",
      quota: {
        windows: [{ accountWide: true, windowSeconds: 18000, usedPercent: 40, resetAtDisplay: "2026-11-27 15:00:00" }],
      },
      usage: { windowKind: "quota", totalTokens: 9999, costs: [{ currency: "USD", estimatedAmount: "9" }] },
    });
    const summary = buildQuotaSummary({ accounts: [account(), fiveHourOnly], now });

    expect(summary.accounts).toHaveLength(2);
    expect(summary.week.totalTokens).toBe(1000);
    expect(summary.week.costUsd).toBe(1.25);
  });

  it("uses recorded usage as the floor for accounts that have no forecast yet", () => {
    const second = account({ id: "acct_2" });
    const forecasts = {
      acct_1: { forecasts: [{ period: "weekly", estimatedTokens: 4000, estimatedUsd: 5 }] },
      acct_2: { forecasts: [{ period: "weekly", estimatedTokens: null, estimatedUsd: null }] },
    };
    const summary = buildQuotaSummary({ accounts: [account(), second], forecasts, now });
    expect(summary.week.forecastTokens).toBe(5000);
    expect(summary.week.forecastUsd).toBe(6.25);
  });

  it("leaves the forecast empty when no account has one", () => {
    const summary = buildQuotaSummary({ accounts: [account()], now });
    expect(summary.week.forecastTokens).toBeNull();
    expect(summary.week.forecastUsd).toBeNull();
  });

  it("takes total tokens from OpenAI's profile and total cost from CPR's per-account records", () => {
    const profiles = { acct_1: { profile: { summary: { totalTextTokens: 2160000000 } } } };
    // GET /api/admin/usage/insights/diagnostics?dimension=account
    const cost = {
      analytics: { coverageStart: "2026-10-31T01:06:20.270756Z" },
      dimension: "account",
      items: [
        { key: "acct_1", name: "someone@example.com", estimatedCost: "275.11237037", totalTokens: 1581157189 },
        { key: "acct_other", name: "other@example.com", estimatedCost: "92.8", totalTokens: 369974306 },
      ],
    };
    const summary = buildQuotaSummary({ accounts: [account()], profiles, cost, now });
    expect(summary.total).toEqual({
      tokens: 2160000000,
      costUsd: 275.1124,
      costSince: "2026-10-31T01:06:20.270756Z",
    });
    expect(JSON.stringify(summary)).not.toContain("other@example.com");
  });

  it("leaves the total cost empty when CPR has no records for the shown accounts", () => {
    const cost = { analytics: { coverageStart: null }, items: [{ key: "acct_other", estimatedCost: "9" }] };
    const summary = buildQuotaSummary({ accounts: [account()], cost, now });
    expect(summary.total.costUsd).toBeNull();
  });

  it("marks exhausted and broken accounts", () => {
    const exhausted = account({
      status: "quota_exhausted",
      quota: { windows: [{ ...weeklyWindow, usedPercent: 100 }] },
    });
    const broken = account({ id: "acct_2", status: "error", quota: { windows: [] } });
    const summary = buildQuotaSummary({ accounts: [exhausted, broken], now });
    expect(summary.accounts[0]).toMatchObject({ usedPercent: 100, limitReached: true });
    expect(summary.accounts[1]).toMatchObject({ usedPercent: null, resetAt: null, status: "error" });
  });

  it("returns empty totals when CPR gives no data", () => {
    const summary = buildQuotaSummary({ accounts: [], now });
    expect(summary.accounts).toEqual([]);
    expect(summary.week.totalTokens).toBeNull();
    expect(summary.total).toEqual({ tokens: null, costUsd: null, costSince: null });
    expect(summary.updatedAt).toBe("2026-11-27T03:00:00.000Z");
  });
});
