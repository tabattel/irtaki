import { describe, expect, it } from "vitest";

import { loadMushafPageLayout } from "./load-layout";

describe("loadMushafPageLayout", () => {
  it("loads Hafs layout (mushafId=2) for page 604", async () => {
    const layout = await loadMushafPageLayout(604, 2);

    expect(layout.page).toBe(604);
    expect(layout.lines.some((line) => line.type === "surah_name")).toBe(true);
    expect(layout.lines.some((line) => line.type === "ayah")).toBe(true);
  });

  it("loads Warsh layout (mushafId=4) for page 604 with word and ayah segmentation", async () => {
    const layout = await loadMushafPageLayout(604, 4);

    expect(layout.page).toBe(604);
    const surahNames = layout.lines.filter((line) => line.type === "surah_name");
    expect(surahNames.map((line) => line.surahNumber)).toEqual([112, 113, 114]);

    const allWords = layout.lines.flatMap((line) => line.words);
    expect(allWords[0]).toMatchObject({
      surah: 112,
      ayah: 1,
      word: 1,
    });
    expect(allWords.some((word) => word.text === "۝٤")).toBe(true);
  });

  it("rejects unsupported mushafId", async () => {
    await expect(loadMushafPageLayout(1, 999)).rejects.toThrow(
      "Unsupported Mushaf layout",
    );
  });
});
