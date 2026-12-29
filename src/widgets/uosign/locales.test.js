import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const LOCALES = ["en", "ja", "zh-Hans"];
// every state key sign-view.mjs can hand to the card
const STATES = [
  "awake",
  "nightSleep",
  "manualSleep",
  "low",
  "critical",
  "empty",
  "lost",
  "none",
  "quiet",
  "never",
  "unavailable",
];

function loadNamespace(locale) {
  const filePath = path.join(process.cwd(), "public", "locales", locale, "common.json");

  return JSON.parse(fs.readFileSync(filePath, "utf8")).uosign;
}

describe("widgets/uosign/locales", () => {
  it("names every state the card can show, in every locale", () => {
    for (const locale of LOCALES) {
      const states = loadNamespace(locale).widget?.state ?? {};
      for (const state of STATES) {
        expect(states[state], `${locale} widget.state.${state}`).toBeTruthy();
      }
      expect(Object.keys(states).sort(), `${locale} has extra or missing states`).toEqual([...STATES].sort());
    }
  });

  it("describes the trend for screen readers in every locale", () => {
    for (const locale of LOCALES) {
      expect(loadNamespace(locale).widget?.trend, `${locale} widget.trend`).toBeTruthy();
    }
  });

  it("keeps the last-report line the card borrows from the strip", () => {
    for (const locale of LOCALES) {
      expect(loadNamespace(locale).lastReport, `${locale} lastReport`).toContain("{{time}}");
    }
  });
});
