import { beforeEach, describe, expect, it, vi } from "vitest";

const { getDailyEvidenceMock, getAuthenticatedUserMock } = vi.hoisted(() => ({
  getDailyEvidenceMock: vi.fn(),
  getAuthenticatedUserMock: vi.fn(),
}));

vi.mock("@/auth/http/get-authenticated-user", () => ({
  getAuthenticatedUserFromRequest: getAuthenticatedUserMock,
}));

vi.mock("@/application/hadef/hadef-service", () => ({
  HadefService: class {
    getDailyEvidence = getDailyEvidenceMock;
  },
}));

import { GET } from "./route";

const context = {
  params: Promise.resolve({ id: "hadef-1" }),
};

describe("GET /api/hadefs/[id]/evidence", () => {
  beforeEach(() => {
    getDailyEvidenceMock.mockReset();
    getAuthenticatedUserMock.mockReset();
  });

  it("refuse une requête non authentifiée", async () => {
    getAuthenticatedUserMock.mockResolvedValue(null);

    const response = await GET(
      new Request("http://localhost/api/hadefs/hadef-1/evidence?learnerId=learner-1&from=2026-11-26&to=2026-11-27"),
      context,
    );

    expect(response.status).toBe(401);
  });

  it("exige les deux bornes de période", async () => {
    getAuthenticatedUserMock.mockResolvedValue({ id: "user-1" });

    const response = await GET(
      new Request("http://localhost/api/hadefs/hadef-1/evidence?learnerId=learner-1&from=2026-11-26"),
      context,
    );

    expect(response.status).toBe(400);
    expect(getDailyEvidenceMock).not.toHaveBeenCalled();
  });

  it("refuse une période inversée", async () => {
    getAuthenticatedUserMock.mockResolvedValue({ id: "user-1" });

    const response = await GET(
      new Request("http://localhost/api/hadefs/hadef-1/evidence?learnerId=learner-1&from=2026-11-27&to=2026-11-26"),
      context,
    );

    expect(response.status).toBe(400);
    expect(getDailyEvidenceMock).not.toHaveBeenCalled();
  });

  it("retourne les preuves pour une période valide", async () => {
    getAuthenticatedUserMock.mockResolvedValue({ id: "user-1" });

    const evidence = [{ ayahId: 42, recordedAt: "2026-11-26T10:00:00.000Z" }];
    getDailyEvidenceMock.mockResolvedValue(evidence);

    const response = await GET(
      new Request("http://localhost/api/hadefs/hadef-1/evidence?learnerId=learner-1&from=2026-11-26T00%3A00%3A00.000Z&to=2026-11-27T00%3A00%3A00.000Z"),
      context,
    );

    expect(response.status).toBe(200);

    const [userId, learnerId, hadefId, from, to] =
      getDailyEvidenceMock.mock.calls[0];

    expect([userId, learnerId, hadefId]).toEqual([
      "user-1",
      "learner-1",
      "hadef-1",
    ]);
    expect(from).toEqual(new Date("2026-11-26T00:00:00.000Z"));
    expect(to).toEqual(new Date("2026-11-27T00:00:00.000Z"));

    await expect(response.json()).resolves.toEqual({ evidence });
  });
});
