import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("./announcement-banner.module.css", import.meta.url), "utf8");
const component = readFileSync(new URL("./announcement-banner.jsx", import.meta.url), "utf8");

test("announcement banner stays fixed to the viewport and preserves document flow", () => {
  assert.match(css, /\.announcement-banner\s*{[^}]*position:\s*fixed;/s);
  assert.match(css, /\.announcement-banner\s*{[^}]*top:\s*var\(--uosign-alert-height, 0px\);/s);
  assert.match(css, /\.announcement-banner\s*{[^}]*left:\s*0;/s);
  assert.match(css, /\.announcement-banner\s*{[^}]*right:\s*0;/s);
  assert.match(css, /\.announcement-banner-spacer\s*{[^}]*height:\s*40px;/s);
  assert.match(component, /announcement-banner-spacer/);
});

test("announcement banner is portaled outside transformed page wrappers", () => {
  assert.match(component, /createPortal/);
  assert.match(component, /document\.body/);
});

test("the sign battery alert sits above the announcement banner, and its dialog above both", () => {
  const alertCss = readFileSync(new URL("./sign-battery-alert.module.css", import.meta.url), "utf8");
  const alert = readFileSync(new URL("./sign-battery-alert.jsx", import.meta.url), "utf8");

  assert.match(alertCss, /\.sign-battery-alert\s*{[^}]*position:\s*fixed;/s);
  assert.match(alertCss, /\.sign-battery-alert\s*{[^}]*top:\s*0;/s);
  assert.match(alertCss, /\.sign-battery-alert\s*{[^}]*z-index:\s*10000;/s);
  assert.match(css, /\.announcement-banner\s*{[^}]*z-index:\s*9999;/s);
  assert.match(alert, /--uosign-alert-height/);
  assert.match(alert, /createPortal/);
  assert.match(alertCss, /\.sign-battery-dialog\s*{[^}]*z-index:\s*10001;/s);
});
