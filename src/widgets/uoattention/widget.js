import genericProxyHandler from "utils/proxy/handlers/generic";

// `mappings` doubles as the endpoint allowlist: src/pages/api/services/proxy.js rejects any
// endpoint that is not a key here with a 403 and forces the method to GET, so the forbidden
// POST /api/admin/attention/refresh is structurally unreachable from the dashboard.
const widget = {
  api: "{url}/{endpoint}",
  proxyHandler: genericProxyHandler,

  mappings: {
    attention: {
      endpoint: "api/attention",
    },
    logos: {
      endpoint: "api/shops/logos",
    },
    inquiries: {
      endpoint: "api/inquiries/open",
    },
    // お問い合わせ日報: the newest report, and one day's by date. The proxy lets the day through
    // only as YYYY-MM-DD. Running a report again stays an admin action, unreachable here.
    audit: {
      endpoint: "api/inquiries/audit",
    },
    auditDay: {
      endpoint: "api/inquiries/audit/{day}",
      segments: ["day"],
      segmentPatterns: { day: /^\d{4}-\d{2}-\d{2}$/ },
    },
    // the conversations a day's report was written from (masked), read beside it
    auditThreads: {
      endpoint: "api/inquiries/audit/{day}/threads",
      segments: ["day"],
      segmentPatterns: { day: /^\d{4}-\d{2}-\d{2}$/ },
    },
  },
};

export default widget;
