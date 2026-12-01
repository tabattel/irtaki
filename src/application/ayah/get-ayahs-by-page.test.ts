import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findByPageNumber: vi.fn(),
  findByCoordinates: vi.fn(),
  loadMushafPageLayout: vi.fn(),
}));

vi.mock("@irtaki/persistence", () => ({
  AyahRepository: class {
    findByPageNumber = mocks.findByPageNumber;
    findByCoordinates = mocks.findByCoordinates;
  },
}));

vi.mock("@/lib/mushaf/layout/load-layout", () => ({
  loadMushafPageLayout: mocks.loadMushafPageLayout,
}));

import { getAyahsByPage } from "./get-ayahs-by-page";

describe("getAyahsByPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("includes cross-page Warsh ayahs referenced in the page layout", async () => {
    mocks.findByPageNumber.mockResolvedValue([
      { id: 6774, mushafId: 4, surahNumber: 4, number: 45 },
    ]);
    mocks.loadMushafPageLayout.mockResolvedValue({
      page: 86,
      lines: [
        {
          line: 1,
          type: "ayah",
          centered: false,
          surahNumber: null,
          words: [
            { id: 1, key: "4:44:10", surah: 4, ayah: 44, word: 10, text: "نَصِيرًا" },
            { id: 2, key: "4:45:1", surah: 4, ayah: 45, word: 1, text: "وَاللَّهُ" },
          ],
        },
      ],
    });
    mocks.findByCoordinates.mockResolvedValue([
      { id: 6773, mushafId: 4, surahNumber: 4, number: 44 },
    ]);

    const result = await getAyahsByPage(86, 4);

    expect(mocks.findByCoordinates).toHaveBeenCalledWith(
      [{ surahNumber: 4, number: 44 }],
      4,
    );
    expect(result.map((ayah) => ayah.id)).toEqual([6773, 6774]);
  });
});
