// The guide's tabs: an overview and one tab per marketplace, each at its own address, and the
// order of each tab's sections (also their in-page anchors). Section ids are unique within a tab
// and never "background": the site's global CSS pins #background as its fixed wallpaper layer.
export const GUIDE_BASE = "/guide/product-images";

export const PLATFORM_IDS = ["overview", "rakuten", "amazon"];

export const PLATFORM_SECTIONS = {
  overview: ["both", "compare", "platforms"],
  rakuten: ["checklist", "result", "symbols", "text", "border", "bg"],
  amazon: ["submit", "ai", "variants", "specs", "main-image", "all-images"],
};

export function platformPath(id) {
  return id === "overview" ? GUIDE_BASE : `${GUIDE_BASE}/${id}`;
}

// The optional catch-all segment of /guide/product-images/[[...platform]]: none is the overview,
// one known name is that tab, anything else is not a page.
export function resolvePlatform(segments) {
  if (segments === undefined) return "overview";
  const parts = Array.isArray(segments) ? segments : [segments];
  if (parts.length === 0) return "overview";
  if (parts.length !== 1) return null;
  const [id] = parts;
  return id !== "overview" && PLATFORM_IDS.includes(id) ? id : null;
}

// A tab link keeps an explicit ?lang= so a shared link stays in its language from tab to tab.
export function platformHref(id, lang) {
  const path = platformPath(id);
  return lang ? `${path}?lang=${encodeURIComponent(lang)}` : path;
}
