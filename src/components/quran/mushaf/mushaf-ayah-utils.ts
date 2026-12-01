import type { AyahDto } from "@/lib/api/quran";

/**
 * Normalizes page ayahs for a specific mushaf, filtering out ayahs from other
 * mushafs when `mushafId` is present and deduplicating by `(surahNumber, number)`.
 */
export function normalizeMushafAyahs(
  items: AyahDto[],
  mushafId: number,
): AyahDto[] {
  const hasMatchingMushaf = items.some((item) => item.mushafId === mushafId);
  const filtered = hasMatchingMushaf
    ? items.filter(
        (item) => item.mushafId === mushafId || item.mushafId === undefined,
      )
    : items;

  const seen = new Set<string>();
  const unique: AyahDto[] = [];

  for (const ayah of filtered) {
    const key = `${ayah.surahNumber}:${ayah.number}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(ayah);
  }

  return unique;
}
