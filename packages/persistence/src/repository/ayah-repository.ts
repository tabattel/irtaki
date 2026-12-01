import type { Ayah } from "../generated/client";
import { prisma } from "../client/prisma";

const DEFAULT_MUSHAF_ID = 2;

export class AyahRepository {
  findById(id: number): Promise<Ayah | null> {
    return prisma.ayah.findUnique({
      where: { id },
    });
  }

  findBySurahNumber(
    surahNumber: number,
    mushafId: number = DEFAULT_MUSHAF_ID,
  ): Promise<Ayah[]> {
    return prisma.ayah.findMany({
      where: { mushafId, surahNumber },
      orderBy: { number: "asc" },
    });
  }

  findByPageNumber(
    pageNumber: number,
    mushafId: number = DEFAULT_MUSHAF_ID,
  ): Promise<Ayah[]> {
    return prisma.ayah.findMany({
      where: { mushafId, pageNumber },
      orderBy: [{ surahNumber: "asc" }, { number: "asc" }],
    });
  }

  findAllForSearch(mushafId: number = DEFAULT_MUSHAF_ID): Promise<Ayah[]> {
    return prisma.ayah.findMany({
      where: { mushafId },
      orderBy: { id: "asc" },
    });
  }

  findByCoordinates(
    coordinates: Array<{ surahNumber: number; number: number }>,
    mushafId: number = DEFAULT_MUSHAF_ID,
  ): Promise<Ayah[]> {
    if (coordinates.length === 0) {
      return Promise.resolve([]);
    }

    return prisma.ayah.findMany({
      where: {
        mushafId,
        OR: coordinates.map((item) => ({
          surahNumber: item.surahNumber,
          number: item.number,
        })),
      },
      orderBy: [{ surahNumber: "asc" }, { number: "asc" }],
    });
  }
}
