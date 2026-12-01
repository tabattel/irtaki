import { open } from "node:fs/promises";
import { join } from "node:path";

const AUDIO_ROOT = process.env.WARSH_AUDIO_ROOT || "/home/zaki/Projets/storage/audio/opus/02";

const RECITER_DIRECTORIES = {
  "warsh-abdelbasset": "01_abd_albasset",
  "warsh-hosary": "02_hosary_warsh",
  "warsh-dosary": "03_ibrahim_dosary",
  "warsh-laayoun": "04_laayoun_lkouchi",
  "warsh-gharbi": "05_mustapha_gharbi",
  "warsh-omar": "06_omar_l9azabiri",
  "warsh-saber": "07_Saber_abdelhakam",
  "warsh-yacine": "08_yacine_jazairi",
} as const;

export type WarshAudioReciterId = keyof typeof RECITER_DIRECTORIES;

export function isWarshReciterId(
  value: string,
): value is WarshAudioReciterId {
  return Object.prototype.hasOwnProperty.call(RECITER_DIRECTORIES, value);
}

export function resolveWarshAudioFile(
  reciterId: string,
  surahNumber: number,
  ayahNumber: number,
): string | null {
  if (
    !isWarshReciterId(reciterId) ||
    !Number.isInteger(surahNumber) ||
    !Number.isInteger(ayahNumber) ||
    surahNumber < 1 ||
    surahNumber > 114 ||
    ayahNumber < 1 ||
    ayahNumber > 999
  ) {
    return null;
  }

  const directory = RECITER_DIRECTORIES[reciterId];
  const filename =
    `${String(surahNumber).padStart(3, "0")}` +
    `${String(ayahNumber).padStart(3, "0")}.opus`;

  return join(AUDIO_ROOT, directory, filename);
}

const OPUS_SAMPLE_RATE = 48000;
const MAX_OGG_PAGE_SIZE = 65307;
const INVALID_GRANULE = BigInt("18446744073709551615");

const durationCache = new Map<
  string,
  { size: number; mtimeMs: number; durationSeconds: number }
>();

export async function readWarshOpusDuration(
  filePath: string,
): Promise<number> {
  const handle = await open(filePath, "r");

  try {
    const info = await handle.stat();

    if (!info.isFile() || info.size < 64) {
      throw new Error("Invalid audio file");
    }

    const cached = durationCache.get(filePath);

    if (
      cached &&
      cached.size === info.size &&
      cached.mtimeMs === info.mtimeMs
    ) {
      return cached.durationSeconds;
    }

    const head = Buffer.alloc(Math.min(info.size, 256));
    const headRead = await handle.read(head, 0, head.length, 0);

    if (
      headRead.bytesRead !== head.length ||
      head.toString("ascii", 0, 4) !== "OggS" ||
      head.indexOf("OpusHead") < 0
    ) {
      throw new Error("Ogg Opus header not found");
    }

    const tailLength = Math.min(info.size, MAX_OGG_PAGE_SIZE);
    const tail = Buffer.alloc(tailLength);

    const tailRead = await handle.read(
      tail,
      0,
      tailLength,
      info.size - tailLength,
    );

    if (tailRead.bytesRead !== tailLength) {
      throw new Error("Unable to read final Ogg page");
    }

    let finalGranulePosition: bigint | null = null;

    for (let index = tail.length - 27; index >= 0; index -= 1) {
      if (
        tail.readUInt8(index) !== 0x4f ||
        tail.readUInt8(index + 1) !== 0x67 ||
        tail.readUInt8(index + 2) !== 0x67 ||
        tail.readUInt8(index + 3) !== 0x53
      ) {
        continue;
      }

      const segmentCount = tail.readUInt8(index + 26);
      const segmentTableStart = index + 27;
      const segmentTableEnd = segmentTableStart + segmentCount;

      if (segmentTableEnd > tail.length) continue;

      let payloadSize = 0;

      for (
        let segment = segmentTableStart;
        segment < segmentTableEnd;
        segment += 1
      ) {
        payloadSize += tail.readUInt8(segment);
      }

      if (segmentTableEnd + payloadSize !== tail.length) continue;

      const headerType = tail.readUInt8(index + 5);

      if ((headerType & 0x04) === 0) continue;

      const granulePosition = tail.readBigUInt64LE(index + 6);

      if (granulePosition === INVALID_GRANULE) continue;

      finalGranulePosition = granulePosition;
      break;
    }

    if (
      finalGranulePosition === null ||
      finalGranulePosition.toString() === "0"
    ) {
      throw new Error("Final Ogg granule position not found");
    }

    const durationSeconds =
      Number(finalGranulePosition) / OPUS_SAMPLE_RATE;

    if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
      throw new Error("Invalid Opus duration");
    }

    durationCache.set(filePath, {
      size: info.size,
      mtimeMs: info.mtimeMs,
      durationSeconds,
    });

    return durationSeconds;
  } finally {
    await handle.close();
  }
}

export async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  mapper: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;

  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    async () => {
      while (true) {
        const index = cursor;
        cursor += 1;

        if (index >= items.length) return;

        const item = items[index];
        if (item === undefined) return;

        results[index] = await mapper(item);
      }
    },
  );

  await Promise.all(workers);
  return results;
}
