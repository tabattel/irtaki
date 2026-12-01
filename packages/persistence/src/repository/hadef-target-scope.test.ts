import { describe, expect, it } from "vitest";

import {
  buildHadefTargetAyahWhere,
  validateHadefTargetInput,
} from "./hadef-target-scope";

const validTargets: Array<[string, unknown, unknown]> = [
  ["Quran", { scope: "quran" }, {}],
  ["Surah", { scope: "surah", startValue: "114" }, { surahNumber: 114 }],
  [
    "Surah range",
    { scope: "surah_range", startValue: "2", endValue: "3" },
    { surahNumber: { gte: 2, lte: 3 } },
  ],
  ["Juz", { scope: "juz", startValue: "30" }, { juz: 30 }],
  [
    "Hizb",
    { scope: "hizb", startValue: "60" },
    { hizb: { gte: 237, lte: 240 } },
  ],
  [
    "Nisf",
    { scope: "nisf", startValue: "120" },
    { hizb: { gte: 239, lte: 240 } },
  ],
  ["Roboa", { scope: "roboa", startValue: "240" }, { hizb: 240 }],
  ["Page", { scope: "page", startValue: "604" }, { pageNumber: 604 }],
  [
    "Page range",
    { scope: "page_range", startValue: "1", endValue: "604" },
    { pageNumber: { gte: 1, lte: 604 } },
  ],
  ["Ayah", { scope: "ayah", startValue: "6236" }, { id: 6236 }],
  [
    "Ayah range",
    { scope: "ayah_range", startValue: "1", endValue: "6236" },
    { id: { gte: 1, lte: 6236 } },
  ],
];

describe("Hadef target scope resolver", () => {
  it.each(validTargets)(
    "résout correctement %s",
    (_label, target, expectedWhere) => {
      expect(() => validateHadefTargetInput(target)).not.toThrow();
      expect(buildHadefTargetAyahWhere(target)).toEqual(expectedWhere);
    },
  );

  it.each([
    ["Quran avec borne", { scope: "quran", startValue: "1" }],
    ["Surah sans début", { scope: "surah" }],
    ["Surah hors limites", { scope: "surah", startValue: "115" }],
    ["Surah avec fin interdite", {
      scope: "surah",
      startValue: "2",
      endValue: "3",
    }],
    ["Surah range incomplet", {
      scope: "surah_range",
      startValue: "2",
    }],
    ["Surah range inversé", {
      scope: "surah_range",
      startValue: "3",
      endValue: "2",
    }],
    ["Juz hors limites", { scope: "juz", startValue: "31" }],
    ["Hizb hors limites", { scope: "hizb", startValue: "61" }],
    ["Nisf hors limites", { scope: "nisf", startValue: "121" }],
    ["Roboa hors limites", { scope: "roboa", startValue: "241" }],
    ["Page hors limites", { scope: "page", startValue: "605" }],
    ["Page range incomplet", {
      scope: "page_range",
      startValue: "1",
    }],
    ["Ayah hors limites", { scope: "ayah", startValue: "6237" }],
    ["Ayah avec fin interdite", {
      scope: "ayah",
      startValue: "1",
      endValue: "2",
    }],
    ["Ayah range inversé", {
      scope: "ayah_range",
      startValue: "3",
      endValue: "1",
    }],
    ["Valeur non entière", {
      scope: "page",
      startValue: "1.5",
    }],
    ["Scope inconnu", { scope: "unknown", startValue: "1" }],
  ] as Array<[string, unknown]>)(
    "refuse %s",
    (_label, target) => {
      expect(() => validateHadefTargetInput(target)).toThrow();
    },
  );
});
