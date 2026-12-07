import type { AyahDto } from "@/lib/api/quran";

export type WarshImagePageData = {
  schemaVersion: number;
  riwayaId: number;
  mushafId: number;
  page: number;
  image: {
    url: string;
    width: number;
    height: number;
    format: string;
  };
  ayahRegions: {
    segmentId: string;
    ayah: {
      mushafId: number;
      surahNumber: number;
      ayahNumber: number;
      canonicalKey: string;
    };
    displayBBox: [number, number, number, number];
    visibleOnImage: boolean;
  }[];
};

type Props = {
  data: WarshImagePageData | null;
  ayahs: AyahDto[];
  globalAyahs: AyahDto[];
  hideUnrevealedAyahs: boolean;
  revealedAyahIds: ReadonlySet<number>;
  individuallyHiddenAyahIds: ReadonlySet<number>;
  individuallyVisibleAyahIds: ReadonlySet<number>;
  selectedAyahId?: number;
  loading: boolean;
  error: string | null;
};

export function MushafWarshImagePage({
  data,
  ayahs,
  globalAyahs,
  hideUnrevealedAyahs,
  revealedAyahIds,
  individuallyHiddenAyahIds,
  individuallyVisibleAyahIds,
  selectedAyahId,
  loading,
  error,
}: Props) {
  if (loading) {
    return (
      <p className="p-4 text-center text-sm text-[var(--muted)]">
        Chargement de l'image du Mushaf…
      </p>
    );
  }

  if (error) {
    return (
      <p role="alert" className="rounded-lg border border-[var(--border)] p-4 text-center text-sm">
        {error}
      </p>
    );
  }

  if (!data) return null;

  if (
    data.schemaVersion !== 2 ||
    data.riwayaId !== 2 ||
    data.mushafId !== 4 ||
    !data.image.url.startsWith(
      "https://files.irtaki.com/02/images/ahkamlq/",
    )
  ) {
    return (
      <p role="alert" className="p-4 text-center text-sm">
        Données de l'image Warsh invalides.
      </p>
    );
  }

  // Priorité au catalogue global afin de résoudre également
  // les ayahs qui chevauchent une frontière entre deux pages.
  const ayahByKey = new Map<string, AyahDto>();

  for (const ayah of globalAyahs) {
    ayahByKey.set(
      `${ayah.surahNumber}:${ayah.number}`,
      ayah,
    );
  }

  for (const ayah of ayahs) {
    ayahByKey.set(
      `${ayah.surahNumber}:${ayah.number}`,
      ayah,
    );
  }

  const boxes: {
    segmentId: string;
    ayah: AyahDto;
    left: number;
    top: number;
    width: number;
    height: number;
  }[] = [];

  let unmatchedRegions = 0;

  for (const region of data.ayahRegions) {
    if (!region.visibleOnImage || region.ayah.mushafId !== 4) {
      continue;
    }

    const ayah = ayahByKey.get(
      `${region.ayah.surahNumber}:${region.ayah.ayahNumber}`,
    );

    if (!ayah) {
      unmatchedRegions++;
      continue;
    }

    const [x1, y1, x2, y2] = region.displayBBox;

    if (
      ![x1, y1, x2, y2].every(Number.isFinite) ||
      x1 < 0 ||
      y1 < 0 ||
      x2 > data.image.width ||
      y2 > data.image.height ||
      x2 <= x1 ||
      y2 <= y1
    ) {
      unmatchedRegions++;
      continue;
    }

    boxes.push({
      segmentId: region.segmentId,
      ayah,
      left: (x1 / data.image.width) * 100,
      top: (y1 / data.image.height) * 100,
      width: ((x2 - x1) / data.image.width) * 100,
      height: ((y2 - y1) / data.image.height) * 100,
    });
  }

  return (
    <div className="relative mx-auto w-full max-w-[720px] overflow-hidden">
      <img
        src={data.image.url}
        alt={`مصحف ورش — الصفحة ${data.page}`}
        width={data.image.width}
        height={data.image.height}
        draggable={false}
        decoding="async"
        className="block h-auto w-full select-none"
      />

      {boxes.map((box) => (
        <span
          key={box.segmentId}
          data-mushaf-ayah=""
          data-ayah-id={box.ayah.id}
          data-surah-number={box.ayah.surahNumber}
          data-ayah-number={box.ayah.number}
          title={`الآية ${box.ayah.surahNumber}:${box.ayah.number}`}
          style={{
            position: "absolute",
            display: "block",
            left: `${box.left}%`,
            top: `${box.top}%`,
            width: `${box.width}%`,
            height: `${box.height}%`,
            boxSizing: "border-box",
            cursor: "pointer",
            pointerEvents: "auto",
            userSelect: "none",
            backgroundColor:
              individuallyHiddenAyahIds.has(box.ayah.id) ||
              (
                hideUnrevealedAyahs &&
                !individuallyVisibleAyahIds.has(box.ayah.id) &&
                !revealedAyahIds.has(box.ayah.id)
              )
                ? "#ffffff"
                : hideUnrevealedAyahs
                  ? "transparent"
                  : box.ayah.id === selectedAyahId
                    ? "rgba(59, 130, 246, 0.26)"
                    : "transparent",
          }}
        />
      ))}

      {unmatchedRegions > 0 && (
        <p role="status" className="mt-2 text-center text-xs text-[var(--muted)]">
          Zones sans correspondance avec une ayah : {unmatchedRegions}
        </p>
      )}
    </div>
  );
}
