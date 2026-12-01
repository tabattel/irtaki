import { getAyahsBySurah } from "@/application/ayah/get-ayahs-by-surah";
import { NextResponse } from "next/server";

import {
  isWarshReciterId,
  mapWithConcurrency,
  readWarshOpusDuration,
  resolveWarshAudioFile,
} from "@/server/audio/warsh-audio";

function isInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value);
}

export async function POST(request: Request) {
  const parsedBody: unknown = await request.json().catch(() => null);

  if (
    !parsedBody ||
    typeof parsedBody !== "object" ||
    Array.isArray(parsedBody)
  ) {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 },
    );
  }

  const body = parsedBody as Record<string, unknown>;

  const reciterId = body.reciterId;
  const startSurah = body.startSurah;
  const startAyah = body.startAyah;
  const endSurah = body.endSurah;
  const endAyah = body.endAyah;

  if (
    typeof reciterId !== "string" ||
    !isWarshReciterId(reciterId) ||
    !isInteger(startSurah) ||
    !isInteger(startAyah) ||
    !isInteger(endSurah) ||
    !isInteger(endAyah) ||
    startSurah < 1 ||
    startSurah > 114 ||
    endSurah < 1 ||
    endSurah > 114 ||
    startAyah < 1 ||
    endAyah < 1 ||
    startSurah > endSurah ||
    (startSurah === endSurah && startAyah > endAyah)
  ) {
    return NextResponse.json(
      { error: "Invalid Warsh audio range" },
      { status: 400 },
    );
  }

  try {
    const surahNumbers = Array.from(
      { length: endSurah - startSurah + 1 },
      (_, index) => startSurah + index,
    );

    // Mushaf 4 = Warsh. Hafs n'est pas utilisé ici.
    const surahAyahs = await mapWithConcurrency(
      surahNumbers,
      8,
      (surahNumber) => getAyahsBySurah(surahNumber, 4),
    );

    const selectedAyahs = surahAyahs
      .flat()
      .filter(
        (ayah) =>
          (ayah.surahNumber > startSurah ||
            (ayah.surahNumber === startSurah &&
              ayah.number >= startAyah)) &&
          (ayah.surahNumber < endSurah ||
            (ayah.surahNumber === endSurah &&
              ayah.number <= endAyah)),
      )
      .sort(
        (a, b) =>
          a.surahNumber - b.surahNumber || a.number - b.number,
      );

    const firstAyah = selectedAyahs[0];
    const lastAyah = selectedAyahs[selectedAyahs.length - 1];

    if (
      !firstAyah ||
      !lastAyah ||
      firstAyah.surahNumber !== startSurah ||
      firstAyah.number !== startAyah ||
      lastAyah.surahNumber !== endSurah ||
      lastAyah.number !== endAyah
    ) {
      return NextResponse.json(
        { error: "Warsh audio range not found" },
        { status: 404 },
      );
    }

    const durations = await mapWithConcurrency(
      selectedAyahs,
      12,
      async (ayah) => {
        const filePath = resolveWarshAudioFile(
          reciterId,
          ayah.surahNumber,
          ayah.number,
        );

        if (!filePath) {
          throw new Error("Warsh audio resource not found");
        }

        return readWarshOpusDuration(filePath);
      },
    );

    const totalDurationSeconds = durations.reduce(
      (total, duration) => total + duration,
      0,
    );

    if (
      !Number.isFinite(totalDurationSeconds) ||
      totalDurationSeconds <= 0
    ) {
      throw new Error("Invalid total Warsh audio duration");
    }

    return NextResponse.json({
      data: {
        ayahCount: selectedAyahs.length,
        totalDurationSeconds,
      },
    });
  } catch (error) {
    console.error("[AUDIO][WARSH][DURATION]", error);

    return NextResponse.json(
      { error: "Unable to calculate Warsh audio duration" },
      { status: 500 },
    );
  }
}
