import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getAyahsByPage: vi.fn(),
}));

vi.mock("@/application/ayah/get-ayahs-by-page", () => ({
  getAyahsByPage: mocks.getAyahsByPage,
}));

import { GET } from "./route";

describe("GET /api/ayahs/page/[page]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("passes undefined mushafId when omitted", async () => {
    mocks.getAyahsByPage.mockResolvedValue([{ id: 6222, number: 1 }]);

    const response = await GET(
      new Request("http://localhost/api/ayahs/page/604"),
      { params: Promise.resolve({ page: "604" }) },
    );

    expect(response.status).toBe(200);
    expect(mocks.getAyahsByPage).toHaveBeenCalledWith(604, undefined);
    await expect(response.json()).resolves.toEqual({
      data: [{ id: 6222, number: 1 }],
    });
  });

  it("passes parsed mushafId when provided", async () => {
    mocks.getAyahsByPage.mockResolvedValue([{ id: 6222, number: 1 }]);

    const response = await GET(
      new Request("http://localhost/api/ayahs/page/604?mushafId=2"),
      { params: Promise.resolve({ page: "604" }) },
    );

    expect(response.status).toBe(200);
    expect(mocks.getAyahsByPage).toHaveBeenCalledWith(604, 2);
  });

  it("returns 400 when mushafId is invalid", async () => {
    const response = await GET(
      new Request("http://localhost/api/ayahs/page/604?mushafId=abc"),
      { params: Promise.resolve({ page: "604" }) },
    );

    expect(response.status).toBe(400);
    expect(mocks.getAyahsByPage).not.toHaveBeenCalled();
  });
});
