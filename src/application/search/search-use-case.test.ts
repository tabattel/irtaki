import { describe, expect, it } from "vitest";

import { SearchUseCase } from "./search-use-case";

describe("SearchUseCase", () => {
  it("searches ayah text and surah names", async () => {
    const ayahRepository = {
      findAllForSearch: async () => [
        {
          id: 1,
          mushafId: 2,
          number: 1,
          surahNumber: 1,
          pageNumber: 1,
          juz: 1,
          hizb: 1,
          manzil: 1,
          ruku: 1,
          marker: "1:1",
          numberInHafs: [1],
          text: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
        },
        {
          id: 2,
          mushafId: 2,
          number: 2,
          surahNumber: 1,
          pageNumber: 1,
          juz: 1,
          hizb: 1,
          manzil: 1,
          ruku: 1,
          marker: "1:2",
          numberInHafs: [2],
          text: "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ",
        },
      ],
    };

    const surahRepository = {
      findAll: async () => [
        {
          id: 1,
          number: 1,
          name: "الفاتحة",
          codedName: null,
          translatedName: null,
          numberOfAyahs: 7,
          firstPage: 1,
          lastPage: 1,
          firstJuz: 1,
          revelationType: "meccan" as const,
          revelationOrder: 5,
        },
      ],
    };

    const useCase = new SearchUseCase(ayahRepository, surahRepository);

    const response = await useCase.execute({
      query: "الفاتحة",
      mode: "partial",
    });

    expect(response.rootSearchAvailable).toBe(false);
    expect(response.total).toBe(1);
    expect(response.results[0]).toMatchObject({
      source: "surah",
      surahNumber: 1,
      surahName: "الفاتحة",
    });
  });

  it("returns empty results for an empty query", async () => {
    const ayahRepository = {
      findAllForSearch: async () => [],
    };

    const surahRepository = {
      findAll: async () => [],
    };

    const useCase = new SearchUseCase(ayahRepository, surahRepository);

    const response = await useCase.execute({
      query: "   ",
      mode: "exact",
    });

    expect(response.results).toEqual([]);
    expect(response.total).toBe(0);
  });
});
