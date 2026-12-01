import { beforeEach, describe, expect, it, vi } from "vitest";

const { synchronizeMock, getAuthenticatedUserMock } = vi.hoisted(() => ({
  synchronizeMock: vi.fn(),
  getAuthenticatedUserMock: vi.fn(),
}));

vi.mock("@/auth/http/get-authenticated-user", () => ({
  getAuthenticatedUserFromRequest: getAuthenticatedUserMock,
}));

vi.mock("@/application/hadef/hadef-service", () => ({
  HadefService: class {
    synchronizeProgress = synchronizeMock;
  },
}));

import { POST } from "./route";

const context = {
  params: Promise.resolve({ id: "hadef-1" }),
};

describe("POST /api/hadefs/[id]/progress/synchronize", () => {
  beforeEach(() => {
    synchronizeMock.mockReset();
    getAuthenticatedUserMock.mockReset();
  });

  it("refuse une requête non authentifiée", async () => {
    getAuthenticatedUserMock.mockResolvedValue(null);

    const response = await POST(
      new Request("http://localhost/api/hadefs/hadef-1/progress/synchronize?learnerId=learner-1", {
        method: "POST",
      }),
      context,
    );

    expect(response.status).toBe(401);
  });

  it("exige le learnerId", async () => {
    getAuthenticatedUserMock.mockResolvedValue({ id: "user-1" });

    const response = await POST(
      new Request("http://localhost/api/hadefs/hadef-1/progress/synchronize", {
        method: "POST",
      }),
      context,
    );

    expect(response.status).toBe(400);
    expect(synchronizeMock).not.toHaveBeenCalled();
  });

  it("synchronise les preuves après authentification", async () => {
    getAuthenticatedUserMock.mockResolvedValue({ id: "user-1" });

    const result = {
      hadefId: "hadef-1",
      targetAyahCount: 100,
      completedUniqueAyahCount: 20,
      importedActivityAyahCount: 24,
      newUniqueAyahCount: 20,
      globalPercent: 20,
      completed: false,
    };

    synchronizeMock.mockResolvedValue(result);

    const response = await POST(
      new Request("http://localhost/api/hadefs/hadef-1/progress/synchronize?learnerId=learner-1", {
        method: "POST",
      }),
      context,
    );

    expect(response.status).toBe(200);
    expect(synchronizeMock).toHaveBeenCalledWith(
      "user-1",
      "learner-1",
      "hadef-1",
    );

    await expect(response.json()).resolves.toEqual({ result });
  });
});
