import { beforeEach, describe, expect, it, vi } from "vitest";

import createMockRes from "test-utils/create-mock-res";

const { getPrivateWidgetOptions, httpProxy, logger } = vi.hoisted(() => ({
  getPrivateWidgetOptions: vi.fn(),
  httpProxy: vi.fn(),
  logger: { error: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));

vi.mock("utils/config/widget-helpers", () => ({ getPrivateWidgetOptions }));
vi.mock("utils/proxy/http", () => ({ httpProxy }));
vi.mock("utils/logger", () => ({ default: () => logger }));

import handler, { resetCprCache } from "pages/api/widgets/uogptquota";

const ok = (data) => [200, "application/json", Buffer.from(JSON.stringify({ code: 200, message: "OK", data }))];

const account = {
  id: "acct_1",
  name: "someone@example.com",
  email: "someone@example.com",
  enabled: true,
  status: "normal",
  planTypeDisplay: "Pro Lite",
  capabilities: { profile: true },
  quota: {
    windows: [{ accountWide: true, windowSeconds: 604800, usedPercent: 58, resetAtDisplay: "2026-12-02 07:00:28" }],
  },
  usage: { windowKind: "weekly", totalTokens: 1000, costs: [{ currency: "USD", estimatedAmount: "2.5" }] },
};

const apiKeyAccount = {
  id: "acct_key",
  name: "zu",
  enabled: true,
  status: "normal",
  authenticationKind: "api_key",
  planTypeDisplay: "未知套餐",
  capabilities: { quota: false, profile: false },
  quota: { windows: [] },
  usage: { windowKind: "general", totalTokens: 7534074, costs: [] },
};

function routeCpr(overrides = {}) {
  httpProxy.mockImplementation(async (url) => {
    const { pathname } = new URL(url);
    if (overrides[pathname]) return overrides[pathname](url);
    switch (pathname) {
      case "/api/admin/accounts":
        return ok({ items: [account], page: {}, summary: {} });
      case "/api/admin/accounts/quota-forecast":
        return ok({ forecasts: [{ period: "weekly", estimatedTokens: 3000, estimatedUsd: 7.5 }] });
      case "/api/admin/accounts/personal-info":
        return ok({ profile: { summary: { totalTextTokens: 123456789 } } });
      case "/api/admin/usage/insights/diagnostics":
        // per-account aggregate; names are whatever CPR recorded, emails included
        return ok({
          analytics: { coverageStart: "2026-10-31T01:06:20.270756Z" },
          dimension: "account",
          items: [
            { key: "acct_1", name: "someone@example.com", estimatedCost: "99.9", totalTokens: 1 },
            { key: "acct_2", name: "second@example.com", estimatedCost: "50", totalTokens: 1 },
          ],
        });
      default:
        return [404, "application/json", Buffer.from("{}")];
    }
  });
}

describe("pages/api/widgets/uogptquota", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetCprCache();
    getPrivateWidgetOptions.mockResolvedValue({ url: "http://cpr.local:28317/", apiKey: "secret-admin-key" });
  });

  it("answers 400 without a CPR url or key", async () => {
    getPrivateWidgetOptions.mockResolvedValueOnce({ url: "http://cpr.local" });
    const res = createMockRes();

    await handler({ query: { index: "1" } }, res);

    expect(res.statusCode).toBe(400);
    expect(httpProxy).not.toHaveBeenCalled();
  });

  it("sends the admin key as a header and returns only numbers", async () => {
    routeCpr();
    const res = createMockRes();

    await handler({ query: { index: "1" } }, res);

    expect(getPrivateWidgetOptions).toHaveBeenCalledWith("uogptquota", "1");
    expect(res.statusCode).toBe(200);
    for (const [url, params] of httpProxy.mock.calls) {
      expect(url.startsWith("http://cpr.local:28317/api/admin/")).toBe(true);
      expect(url).not.toContain("secret-admin-key");
      expect(params.headers["x-api-key"]).toBe("secret-admin-key");
      expect(params.method).toBe("GET");
    }
    const body = JSON.stringify(res.body);
    expect(body).not.toContain("someone@example.com");
    expect(body).not.toContain("acct_1");
    expect(body).not.toContain("secret-admin-key");
    expect(res.body.accounts).toEqual([
      {
        name: null,
        plan: "Pro Lite",
        usedPercent: 58,
        limitReached: false,
        resetAt: "2026-12-01T22:00:28.000Z",
        status: "ok",
        paused: false,
      },
    ]);
    expect(res.body.week).toMatchObject({ totalTokens: 1000, costUsd: 2.5, forecastTokens: 3000, forecastUsd: 7.5 });
    expect(res.body.total).toEqual({ tokens: 123456789, costUsd: 99.9, costSince: "2026-10-31T01:06:20.270756Z" });
  });

  it("asks CPR for a year of OpenAI records grouped by account", async () => {
    routeCpr();
    await handler({ query: { index: "1" } }, createMockRes());

    const costUrl = httpProxy.mock.calls.map(([url]) => new URL(url)).find((u) => u.pathname.endsWith("/diagnostics"));
    expect(costUrl.searchParams.get("dimension")).toBe("account");
    expect(costUrl.searchParams.get("provider")).toBe("openai");
    const span = Date.parse(costUrl.searchParams.get("endTime")) - Date.parse(costUrl.searchParams.get("startTime"));
    expect(span).toBe(365 * 24 * 60 * 60 * 1000);
  });

  it("shows only the accounts named in the accounts option, figures included", async () => {
    const second = {
      ...account,
      id: "acct_2",
      name: "",
      email: "second@example.com",
      usage: { windowKind: "weekly", totalTokens: 5000, costs: [{ currency: "USD", estimatedAmount: "4" }] },
    };
    getPrivateWidgetOptions.mockResolvedValue({
      url: "http://cpr.local:28317/",
      apiKey: "secret-admin-key",
      accounts: ["second@example"],
    });
    routeCpr({ "/api/admin/accounts": () => ok({ items: [account, second], page: {}, summary: {} }) });
    const res = createMockRes();

    await handler({ query: { index: "1" } }, res);

    expect(res.body.accounts).toHaveLength(1);
    expect(res.body.week).toMatchObject({ totalTokens: 5000, costUsd: 4 });
    expect(res.body.total.costUsd).toBe(50);
    const perAccount = httpProxy.mock.calls.map(([url]) => new URL(url).searchParams.get("accountId"));
    expect(perAccount).not.toContain("acct_1");
    expect(JSON.stringify(res.body)).not.toContain("second@example");
  });

  it("skips API-key accounts: no quota row and no forecast or profile calls", async () => {
    routeCpr({ "/api/admin/accounts": () => ok({ items: [account, apiKeyAccount], page: {}, summary: {} }) });
    const res = createMockRes();

    await handler({ query: { index: "1" } }, res);

    expect(res.body.accounts).toHaveLength(1);
    expect(res.body.week.totalTokens).toBe(1000);
    const perAccount = httpProxy.mock.calls.map(([url]) => new URL(url).searchParams.get("accountId"));
    expect(perAccount).not.toContain("acct_key");
  });

  it("answers 502 when the account list fails", async () => {
    routeCpr({ "/api/admin/accounts": () => [500, "application/json", Buffer.from("{}")] });
    const res = createMockRes();

    await handler({ query: { index: "1" } }, res);

    expect(res.statusCode).toBe(502);
    expect(res.body).toEqual({ error: "CPR unavailable" });
  });

  it("treats a rejected admin key as unavailable", async () => {
    routeCpr({
      "/api/admin/accounts": () => [
        401,
        "application/json",
        Buffer.from(JSON.stringify({ code: 40103, message: "管理 API Key 错误", data: null })),
      ],
    });
    const res = createMockRes();

    await handler({ query: { index: "1" } }, res);

    expect(res.statusCode).toBe(502);
  });

  it("still answers when the optional extras fail", async () => {
    const broken = () => [503, "application/json", Buffer.from("{}")];
    routeCpr({
      "/api/admin/accounts/quota-forecast": broken,
      "/api/admin/accounts/personal-info": broken,
      "/api/admin/usage/insights/diagnostics": broken,
    });
    const res = createMockRes();

    await handler({ query: { index: "1" } }, res);

    expect(res.statusCode).toBe(200);
    expect(res.body.accounts).toHaveLength(1);
    expect(res.body.week.forecastTokens).toBeNull();
    expect(res.body.total).toEqual({ tokens: null, costUsd: null, costSince: null });
  });

  it("reuses cached extras instead of asking OpenAI again", async () => {
    routeCpr();
    await handler({ query: { index: "1" } }, createMockRes());
    await handler({ query: { index: "1" } }, createMockRes());

    const profileCalls = httpProxy.mock.calls.filter(([url]) => url.includes("/personal-info"));
    const accountCalls = httpProxy.mock.calls.filter(([url]) => new URL(url).pathname === "/api/admin/accounts");
    expect(profileCalls).toHaveLength(1);
    expect(accountCalls).toHaveLength(1);
  });

  it("does not hang on a CPR that never answers", async () => {
    vi.useFakeTimers();
    try {
      httpProxy.mockImplementation(() => new Promise(() => {}));
      const res = createMockRes();

      const pending = handler({ query: { index: "1" } }, res);
      await vi.advanceTimersByTimeAsync(8000);
      await pending;

      expect(res.statusCode).toBe(502);
    } finally {
      vi.useRealTimers();
    }
  });
});
