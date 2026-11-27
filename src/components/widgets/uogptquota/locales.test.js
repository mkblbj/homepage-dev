import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const LOCALES = ["en", "ja", "zh-Hans"];
const NS = "uogptquota";
const SOURCES = ["uogptquota.jsx"];

function loadNamespace(locale) {
  const filePath = path.join(process.cwd(), "public", "locales", locale, "common.json");
  return JSON.parse(fs.readFileSync(filePath, "utf8"))[NS];
}

function placeholders(text) {
  return [...String(text).matchAll(/{{\s*(\w+)\s*}}/g)].map((m) => m[1]).sort();
}

describe("components/widgets/uogptquota/locales", () => {
  it("has the same keys and placeholders in every locale", () => {
    const reference = loadNamespace("ja");
    expect(reference).toBeTruthy();
    for (const locale of LOCALES) {
      const ns = loadNamespace(locale);
      expect(ns, `${locale} is missing ${NS}`).toBeTruthy();
      expect(Object.keys(ns).sort(), locale).toEqual(Object.keys(reference).sort());
      for (const key of Object.keys(reference)) {
        expect(placeholders(ns[key]), `${locale}.${key}`).toEqual(placeholders(reference[key]));
      }
    }
  });

  it("defines every key the component uses", () => {
    const reference = loadNamespace("ja");
    const used = SOURCES.flatMap((file) => {
      const source = fs.readFileSync(path.join(__dirname, file), "utf8");
      return [...source.matchAll(/t\("uogptquota\.(\w+)"/g)].map((m) => m[1]);
    });
    expect(used.length).toBeGreaterThan(20);
    for (const key of new Set(used)) {
      expect(reference, `ja is missing ${NS}.${key}`).toHaveProperty(key);
    }
  });
});
