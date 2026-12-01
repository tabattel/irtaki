import { describe, expect, it } from "vitest";

import type { AyahDto } from "@/lib/api/quran";

import { normalizeMushafAyahs } from "./mushaf-ayah-utils";

function makeAyah(
  id: number,
  surahNumber: number,
  number: number,
  mushafId?: number,
): AyahDto {
  return {
    id,
    ...(mushafId !== undefined ? { mushafId } : {}),
    number,
    surahNumber,
    text: `ayah ${surahNumber}:${number}`,
    pageNumber: 604,
    juz: 30,
    hizb: 60,
    manzil: 7,
    ruku: 554,
    marker: `${surahNumber}:${number}`,
    numberInHafs: [number],
  };
}

describe("normalizeMushafAyahs", () => {
  it("filters out ayahs belonging to other mushafs and deduplicates by surah/number", () => {
    const mixed = [
      makeAyah(6222, 112, 1, 2),
      makeAyah(12437, 112, 1, 4),
      makeAyah(12438, 112, 2, 4),
      makeAyah(6223, 112, 2, 2),
      makeAyah(6224, 112, 3, 2),
      makeAyah(12439, 112, 3, 4),
    ];

    const normalized = normalizeMushafAyahs(mixed, 2);

    expect(normalized.map((ayah) => ayah.id)).toEqual([6222, 6223, 6224]);
  });

  it("deduplicates entries even when mushafId is absent", () => {
    const duplicated = [
      makeAyah(6222, 112, 1),
      makeAyah(12437, 112, 1),
      makeAyah(6223, 112, 2),
      makeAyah(12438, 112, 2),
    ];

    const normalized = normalizeMushafAyahs(duplicated, 2);

    expect(normalized.map((ayah) => ayah.id)).toEqual([6222, 6223]);
  });
});
