import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findMany: vi.fn(),
  findUnique: vi.fn(),
}));

vi.mock("../client/prisma", () => ({
  prisma: {
    ayah: {
      findMany: mocks.findMany,
      findUnique: mocks.findUnique,
    },
  },
}));

import { AyahRepository } from "./ayah-repository";

describe("AyahRepository", () => {
  const repository = new AyahRepository();

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.findMany.mockResolvedValue([]);
  });

  it("filters findByPageNumber by mushafId=2 by default", async () => {
    await repository.findByPageNumber(604);

    expect(mocks.findMany).toHaveBeenCalledWith({
      where: { mushafId: 2, pageNumber: 604 },
      orderBy: [{ surahNumber: "asc" }, { number: "asc" }],
    });
  });

  it("allows overriding mushafId in findByPageNumber", async () => {
    await repository.findByPageNumber(604, 4);

    expect(mocks.findMany).toHaveBeenCalledWith({
      where: { mushafId: 4, pageNumber: 604 },
      orderBy: [{ surahNumber: "asc" }, { number: "asc" }],
    });
  });

  it("filters findBySurahNumber by mushafId=2 by default", async () => {
    await repository.findBySurahNumber(112);

    expect(mocks.findMany).toHaveBeenCalledWith({
      where: { mushafId: 2, surahNumber: 112 },
      orderBy: { number: "asc" },
    });
  });

  it("filters findAllForSearch by mushafId=2 by default", async () => {
    await repository.findAllForSearch();

    expect(mocks.findMany).toHaveBeenCalledWith({
      where: { mushafId: 2 },
      orderBy: { id: "asc" },
    });
  });
});
