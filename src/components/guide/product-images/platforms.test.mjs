import assert from "node:assert/strict";
import test from "node:test";

import { PLATFORM_IDS, PLATFORM_SECTIONS, platformHref, platformPath, resolvePlatform } from "./platforms.mjs";

test("the bare address is the overview, and each marketplace has its own path", () => {
  assert.equal(resolvePlatform(undefined), "overview");
  assert.equal(resolvePlatform([]), "overview");
  assert.equal(resolvePlatform(["rakuten"]), "rakuten");
  assert.equal(resolvePlatform(["amazon"]), "amazon");
  assert.equal(platformPath("overview"), "/guide/product-images");
  assert.equal(platformPath("amazon"), "/guide/product-images/amazon");
});

test("unknown or nested paths are not pages, and the overview has only one address", () => {
  assert.equal(resolvePlatform(["yahoo"]), null);
  assert.equal(resolvePlatform(["rakuten", "extra"]), null);
  assert.equal(resolvePlatform(["overview"]), null);
});

test("tab links keep an explicit language", () => {
  assert.equal(platformHref("rakuten"), "/guide/product-images/rakuten");
  assert.equal(platformHref("rakuten", "ja"), "/guide/product-images/rakuten?lang=ja");
});

test("every tab has sections, unique within the tab, and none named background", () => {
  for (const id of PLATFORM_IDS) {
    const sections = PLATFORM_SECTIONS[id];
    assert.ok(sections.length > 0, id);
    assert.equal(new Set(sections).size, sections.length, id);
    assert.ok(!sections.includes("background"), id);
  }
});
