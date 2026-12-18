import { isDay } from "./report-model.mjs";

import { formatProxyUrl } from "utils/proxy/api-helpers";

// Where the browser reads a report: the newest one, or one day's. Both go through
// /api/services/proxy under the uoattention widget's mappings (audit / auditDay), so the page
// never learns EC Manager's address.
export function reportUrl(widget, day) {
  if (!widget) return null;
  if (!day) return formatProxyUrl(widget, "audit");
  if (!isDay(day)) return null;
  return `${formatProxyUrl(widget, "auditDay")}&segments=${encodeURIComponent(JSON.stringify({ day }))}`;
}

export function openListUrl(widget) {
  return widget ? formatProxyUrl(widget, "inquiries") : null;
}

export function reportHref(day, section) {
  const query = isDay(day) ? `?day=${day}` : "";
  return `/inquiry-report${query}${section ? `#${section}` : ""}`;
}
