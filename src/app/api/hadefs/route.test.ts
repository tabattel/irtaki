import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  listMock,
  createMock,
  getAuthenticatedUserMock,
} = vi.hoisted(() => ({
  listMock: vi.fn(),
  createMock: vi.fn(),
  getAuthenticatedUserMock: vi.fn(),
}));

vi.mock("@/auth/http/get-authenticated-user", () => ({
  getAuthenticatedUserFromRequest: getAuthenticatedUserMock,
}));

vi.mock("@/application/hadef/hadef-service", () => ({
  HadefService: class {
    list = listMock;
    create = createMock;
  },
}));

import { GET, POST } from "./route";

describe("/api/hadefs", () => {
  beforeEach(() => {
    listMock.mockReset();
    createMock.mockReset();
    getAuthenticatedUserMock.mockReset();
  });

  it("refuse une liste sans authentification", async () => {
    getAuthenticatedUserMock.mockResolvedValue(null);

    const response = await GET(
      new Request("http://localhost/api/hadefs?learnerId=learner-1"),
    );

    expect(response.status).toBe(401);
  });

  it("exige learnerId pour lister les Hadef", async () => {
    getAuthenticatedUserMock.mockResolvedValue({ id: "user-1" });

    const response = await GET(
      new Request("http://localhost/api/hadefs"),
    );

    expect(response.status).toBe(400);
    expect(listMock).not.toHaveBeenCalled();
  });

  it("liste les Hadef après authentification", async () => {
    getAuthenticatedUserMock.mockResolvedValue({ id: "user-1" });
    listMock.mockResolvedValue([{ id: "hadef-1" }]);

    const response = await GET(
      new Request("http://localhost/api/hadefs?learnerId=learner-1"),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      hadefs: [{ id: "hadef-1" }],
    });
    expect(listMock).toHaveBeenCalledWith("user-1", "learner-1");
  });

  it("crée un Hadef et convertit les dates JSON en Date", async () => {
    getAuthenticatedUserMock.mockResolvedValue({ id: "user-1" });
    createMock.mockResolvedValue({ id: "hadef-1" });

    const request = new Request("http://localhost/api/hadefs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        learnerId: "learner-1",
        title: "Mémoriser une sélection",
        nachat: "memorize",
        allowRepeatedContent: false,
        startDate: "2026-11-26T00:00:00.000Z",
        target: {
          scope: "ayah_range",
          startValue: "1",
          endValue: "3",
          ayahIds: [1, 2, 3],
        },
      }),
    });

    const response = await POST(request);

    expect(response.status).toBe(201);
    expect(createMock).toHaveBeenCalledTimes(1);

    const input = createMock.mock.calls[0][1];

    expect(input.learnerId).toBe("learner-1");
    expect(input.startDate).toBeInstanceOf(Date);
    expect(input.target.ayahIds).toEqual([1, 2, 3]);

    await expect(response.json()).resolves.toEqual({
      hadef: { id: "hadef-1" },
    });
  });

  it.each(["00:00", "08:30", "23:59"])(
    "accepte une heure valide : %s",
    async (timeOfDay) => {
      getAuthenticatedUserMock.mockResolvedValue({ id: "user-1" });
      createMock.mockResolvedValue({ id: "hadef-1" });

      const request = new Request("http://localhost/api/hadefs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          learnerId: "learner-1",
          title: "Mémoriser une sélection",
          nachat: "memorize",
          allowRepeatedContent: false,
          startDate: "2026-11-26T00:00:00.000Z",
          target: {
            scope: "ayah_range",
            startValue: "1",
            endValue: "3",
            ayahIds: [1, 2, 3],
          },
          schedule: {
            timeOfDay,
          },
        }),
      });

      const response = await POST(request);

      expect(response.status).toBe(201);
      expect(createMock).toHaveBeenCalledTimes(1);
      expect(createMock.mock.calls[0][1].schedule.timeOfDay).toBe(timeOfDay);
    },
  );

  it("refuse une requête de création invalide", async () => {
    getAuthenticatedUserMock.mockResolvedValue({ id: "user-1" });

    const request = new Request("http://localhost/api/hadefs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        learnerId: "learner-1",
        title: "Hadef incomplet",
      }),
    });

    const response = await POST(request);

    expect(response.status).toBe(400);
    expect(createMock).not.toHaveBeenCalled();
  });

  it.each([
    ["titre vide", { title: "   " }],
    ["titre trop long", { title: "x".repeat(181) }],
    ["description trop longue", { description: "x".repeat(2001) }],
    ["cible vide", { target: { scope: "ayah", ayahIds: [] } }],
    [
      "cible dépassant 6236 ayah uniques",
      {
        target: {
          scope: "quran",
          ayahIds: Array.from({ length: 6237 }, (_, index) => index + 1),
        },
      },
    ],
    ["date de fin antérieure", { endDate: "2026-11-25T00:00:00.000Z" }],
    ["durée sans unité", { durationValue: 2 }],
    ["unité sans durée", { durationUnit: "week" }],
    ["récurrence sans période", { schedule: { recurring: true } }],
    ["heure invalide", { schedule: { timeOfDay: "25:90" } }],
    ["quantité journalière sans unité", {
      schedule: { dailyTargetQuantity: 2 },
    }],
    ["unité journalière sans quantité", {
      schedule: { dailyTargetUnit: "ayah" },
    }],
    ["quantité journalière nulle", {
      schedule: { dailyTargetQuantity: 0, dailyTargetUnit: "ayah" },
    }],
    ["page hors limites", {
      target: { scope: "page", startValue: "605", ayahIds: [1] },
    }],
    ["plage Ayah inversée", {
      target: {
        scope: "ayah_range",
        startValue: "3",
        endValue: "1",
        ayahIds: [1, 2, 3],
      },
    }],
  ] as Array<[string, Record<string, unknown>]>)(
    "refuse une création avec %s avant le service",
    async (_description, overrides) => {
      getAuthenticatedUserMock.mockResolvedValue({ id: "user-1" });

      const body = {
        learnerId: "learner-1",
        title: "Mémoriser une sélection",
        nachat: "memorize",
        allowRepeatedContent: false,
        startDate: "2026-11-26T00:00:00.000Z",
        target: {
          scope: "ayah_range",
          startValue: "1",
          endValue: "3",
          ayahIds: [1, 2, 3],
        },
        ...overrides,
      };

      const request = new Request("http://localhost/api/hadefs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });

      const response = await POST(request);

      expect(response.status).toBe(400);
      expect(createMock).not.toHaveBeenCalled();
    },
  );

  it("refuse un JSON mal formé", async () => {
    getAuthenticatedUserMock.mockResolvedValue({ id: "user-1" });

    const request = new Request("http://localhost/api/hadefs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{invalid",
    });

    const response = await POST(request);

    expect(response.status).toBe(400);
    expect(createMock).not.toHaveBeenCalled();
  });
});
