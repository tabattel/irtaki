import { beforeEach, describe, expect, it, vi } from "vitest";

const { getGlobalSummaryMock, getAuthenticatedUserMock } = vi.hoisted(() => ({
  getGlobalSummaryMock: vi.fn(),
  getAuthenticatedUserMock: vi.fn(),
}));

vi.mock("@/auth/http/get-authenticated-user", () => ({
  getAuthenticatedUserFromRequest: getAuthenticatedUserMock,
}));

vi.mock("@/application/hadef/hadef-service", () => ({
  HadefService: class {
    getGlobalSummary = getGlobalSummaryMock;
  },
}));

import { GET } from "./route";

const context = {
  params: Promise.resolve({ id: "hadef-1" }),
};

describe("GET /api/hadefs/[id]/progress", () => {
  beforeEach(() => {
    getGlobalSummaryMock.mockReset();
    getAuthenticatedUserMock.mockReset();
  });

  it("refuse une requête non authentifiée", async () => {
    getAuthenticatedUserMock.mockResolvedValue(null);

    const response = await GET(
      new Request("http://localhost/api/hadefs/hadef-1/progress?learnerId=learner-1"),
      context,
    );

    expect(response.status).toBe(401);
  });

  it("exige le learnerId", async () => {
    getAuthenticatedUserMock.mockResolvedValue({ id: "user-1" });

    const response = await GET(
      new Request("http://localhost/api/hadefs/hadef-1/progress"),
      context,
    );

    expect(response.status).toBe(400);
    expect(getGlobalSummaryMock).not.toHaveBeenCalled();
  });

  it("retourne le résumé global sans déclencher de synchronisation", async () => {
    getAuthenticatedUserMock.mockResolvedValue({ id: "user-1" });

    const summary = {
      hadefId: "hadef-1",
      status: "active",
      targetAyahCount: 100,
      completedUniqueAyahCount: 25,
      globalPercent: 25,
      completed: false,
    };

    getGlobalSummaryMock.mockResolvedValue(summary);

    const response = await GET(
      new Request("http://localhost/api/hadefs/hadef-1/progress?learnerId=learner-1"),
      context,
    );

    expect(response.status).toBe(200);
    expect(getGlobalSummaryMock).toHaveBeenCalledWith(
      "user-1",
      "learner-1",
      "hadef-1",
    );

    await expect(response.json()).resolves.toEqual({ summary });
  });
});
