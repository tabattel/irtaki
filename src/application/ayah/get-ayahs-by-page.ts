import { AyahRepository } from "@irtaki/persistence";

import { loadMushafPageLayout } from "@/lib/mushaf/layout/load-layout";

export async function getAyahsByPage(pageNumber: number, mushafId?: number) {
  const repository = new AyahRepository();
  const ayahs = await repository.findByPageNumber(pageNumber, mushafId);

  if (mushafId !== 4 || pageNumber < 1 || pageNumber > 604) {
    return ayahs;
  }

  // Some Warsh ayahs span a page boundary (their words finish at the top of the
  // next page while DB pageNumber records their starting page). Include any
  // ayah referenced in this page's layout so every line renders & is selectable.
  const layout = await loadMushafPageLayout(pageNumber, mushafId).catch(
    () => null,
  );
  if (!layout) {
    return ayahs;
  }

  const presentKeys = new Set(
    ayahs.map((ayah) => `${ayah.surahNumber}:${ayah.number}`),
  );
  const missingCoordinates: Array<{ surahNumber: number; number: number }> = [];
  const seenMissing = new Set<string>();

  for (const line of layout.lines) {
    for (const word of line.words) {
      const key = `${word.surah}:${word.ayah}`;
      if (presentKeys.has(key) || seenMissing.has(key)) continue;
      seenMissing.add(key);
      missingCoordinates.push({ surahNumber: word.surah, number: word.ayah });
    }
  }

  if (missingCoordinates.length === 0) {
    return ayahs;
  }

  const extraAyahs = await repository.findByCoordinates(
    missingCoordinates,
    mushafId,
  );

  return [...extraAyahs, ...ayahs].sort(
    (a, b) => a.surahNumber - b.surahNumber || a.number - b.number,
  );
}
