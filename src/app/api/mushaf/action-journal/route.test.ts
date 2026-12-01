import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getAuthenticatedUserFromRequest: vi.fn(),
  findLearnerById: vi.fn(),
  findManyByLearnerId: vi.fn(),
  createForLearner: vi.fn(),
  findAyahs: vi.fn(),
}));

vi.mock("@/auth/http/get-authenticated-user", () => ({
  getAuthenticatedUserFromRequest:
    mocks.getAuthenticatedUserFromRequest,
}));

vi.mock("@irtaki/persistence", () => ({
  LearnerRepository: class {
    findById = mocks.findLearnerById;
  },
  MushafActionEventRepository: class {
    findManyByLearnerId = mocks.findManyByLearnerId;
    createForLearner = mocks.createForLearner;
  },
  prisma: {
    ayah: {
      findMany: mocks.findAyahs,
    },
  },
}));

import { GET, POST } from "./route";

const USER = {
  id: "user-1",
  email: "user@example.com",
  name: "Test User",
};

const LEARNER = {
  id: "learner-1",
  userId: "user-1",
};

const EVENT = {
  id: "event-1",
  learnerId: "learner-1",
  action: "color",
  label: "لون",
};

function createGetRequest(query = "") {
  return new Request(
    `http://localhost/api/mushaf/action-journal${query}`,
  );
}

function createPostRequest(
  body: unknown,
  rawBody?: string,
) {
  return new Request(
    "http://localhost/api/mushaf/action-journal",
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: rawBody ?? JSON.stringify(body),
    },
  );
}

describe("/api/mushaf/action-journal", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.getAuthenticatedUserFromRequest.mockResolvedValue(USER);
    mocks.findLearnerById.mockResolvedValue(LEARNER);
    mocks.findManyByLearnerId.mockResolvedValue([]);
    mocks.createForLearner.mockResolvedValue(EVENT);
    mocks.findAyahs.mockResolvedValue([]);
  });

  describe("GET", () => {
    it("returns 401 without authentication", async () => {
      mocks.getAuthenticatedUserFromRequest.mockResolvedValue(null);

      const response = await GET(createGetRequest("?learnerId=learner-1"));

      expect(response.status).toBe(401);
      await expect(response.json()).resolves.toEqual({
        error: "UNAUTHORIZED",
      });

      expect(mocks.findLearnerById).not.toHaveBeenCalled();
      expect(mocks.findManyByLearnerId).not.toHaveBeenCalled();
    });

    it("rejects a learner not owned by the authenticated user", async () => {
      mocks.findLearnerById.mockResolvedValue(null);

      const response = await GET(createGetRequest("?learnerId=learner-foreign"));

      expect(response.status).toBe(404);
      await expect(response.json()).resolves.toEqual({
        error: "LEARNER_NOT_FOUND",
      });

      expect(mocks.findLearnerById).toHaveBeenCalledWith(
        "learner-foreign",
        USER.id,
      );
      expect(mocks.findManyByLearnerId).not.toHaveBeenCalled();
    });

    it("returns events for the owned learner with the requested filters", async () => {
      mocks.findManyByLearnerId.mockResolvedValue([EVENT]);

      const response = await GET(
        createGetRequest(
          "?learnerId=learner-1&take=20&action=color",
        ),
      );

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({
        events: [EVENT],
      });

      expect(mocks.findLearnerById).toHaveBeenCalledWith(
        "learner-1",
        USER.id,
      );

      expect(mocks.findManyByLearnerId).toHaveBeenCalledWith(
        "learner-1",
        {
          take: 20,
          action: "color",
        },
      );
    });
  });

  describe("POST", () => {
    it("returns 401 without authentication", async () => {
      mocks.getAuthenticatedUserFromRequest.mockResolvedValue(null);

      const response = await POST(
        createPostRequest({
          learnerId: "learner-1",
          action: "color",
          label: "لون",
          references: ["2:255"],
        }),
      );

      expect(response.status).toBe(401);
      expect(mocks.findLearnerById).not.toHaveBeenCalled();
      expect(mocks.findAyahs).not.toHaveBeenCalled();
    });

    it("rejects invalid JSON", async () => {
      const response = await POST(
        createPostRequest({}, "{invalid-json"),
      );

      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toEqual({
        error: "INVALID_JSON",
      });

      expect(mocks.findLearnerById).not.toHaveBeenCalled();
    });

    it("rejects invalid ayah references", async () => {
      const response = await POST(
        createPostRequest({
          learnerId: "learner-1",
          action: "color",
          label: "لون",
          references: ["معرّف الآية 123"],
        }),
      );

      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toEqual({
        error: "INVALID_AYAH_REFERENCES",
      });

      expect(mocks.findAyahs).not.toHaveBeenCalled();
      expect(mocks.createForLearner).not.toHaveBeenCalled();
    });

    it("rejects a learner not owned by the authenticated user", async () => {
      mocks.findLearnerById.mockResolvedValue(null);

      const response = await POST(
        createPostRequest({
          learnerId: "learner-foreign",
          action: "color",
          label: "لون",
          references: ["2:255"],
        }),
      );

      expect(response.status).toBe(404);
      await expect(response.json()).resolves.toEqual({
        error: "LEARNER_NOT_FOUND",
      });

      expect(mocks.findAyahs).not.toHaveBeenCalled();
      expect(mocks.createForLearner).not.toHaveBeenCalled();
    });

    it("rejects references that do not exist in the Quran database", async () => {
      mocks.findAyahs.mockResolvedValue([]);

      const response = await POST(
        createPostRequest({
          learnerId: "learner-1",
          action: "color",
          label: "لون",
          references: ["2:255"],
        }),
      );

      expect(response.status).toBe(404);
      await expect(response.json()).resolves.toEqual({
        error: "AYAH_NOT_FOUND",
        references: ["2:255"],
      });

      expect(mocks.createForLearner).not.toHaveBeenCalled();
    });

    it("creates an event using resolved database ayah IDs", async () => {
      const occurredAt = "2026-11-23T10:30:00.000Z";

      mocks.findAyahs.mockResolvedValue([
        {
          id: 255,
          surahNumber: 2,
          number: 255,
        },
        {
          id: 1,
          surahNumber: 1,
          number: 1,
        },
      ]);

      const response = await POST(
        createPostRequest({
          learnerId: "learner-1",
          action: "color",
          label: "لون",
          references: ["2:255", "1:1"],
          occurredAt,
          details: "Modification de couleur",
          causeId: "qiraa.ayah.colors.c01",
          causeLabel: "Couleur rouge",
          color: "#ff0000",
        }),
      );

      expect(response.status).toBe(201);
      await expect(response.json()).resolves.toEqual({
        event: EVENT,
      });

      expect(mocks.findAyahs).toHaveBeenCalledWith({
        where: {
          OR: [
            {
              surahNumber: 2,
              number: 255,
            },
            {
              surahNumber: 1,
              number: 1,
            },
          ],
        },
        select: {
          id: true,
          surahNumber: true,
          number: true,
        },
      });

      expect(mocks.createForLearner).toHaveBeenCalledWith({
        learnerId: "learner-1",
        action: "color",
        label: "لون",
        ayahIds: [255, 1],
        occurredAt: new Date(occurredAt),
        details: "Modification de couleur",
        causeId: "qiraa.ayah.colors.c01",
        causeLabel: "Couleur rouge",
        color: "#ff0000",
      });
    });
  });
});
