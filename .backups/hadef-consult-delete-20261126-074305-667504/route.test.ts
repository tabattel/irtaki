import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  getMock,
  updateStatusMock,
  deleteMock,
  getAuthenticatedUserMock,
} = vi.hoisted(() => ({
  getMock: vi.fn(),
  updateStatusMock: vi.fn(),
  deleteMock: vi.fn(),
  getAuthenticatedUserMock: vi.fn(),
}));

vi.mock("@/auth/http/get-authenticated-user", () => ({
  getAuthenticatedUserFromRequest: getAuthenticatedUserMock,
}));

vi.mock("@/application/hadef/hadef-service", () => ({
  HadefService: class {
    get = getMock;
    updateStatus = updateStatusMock;
    delete = deleteMock;
  },
}));

import { DELETE, GET, PATCH } from "./route";

const context = {
  params: Promise.resolve({ id: "hadef-1" }),
};

describe("/api/hadefs/[id]", () => {
  beforeEach(() => {
    getMock.mockReset();
    updateStatusMock.mockReset();
    deleteMock.mockReset();
    getAuthenticatedUserMock.mockReset();
  });

  it("refuse l'accès sans authentification", async () => {
    getAuthenticatedUserMock.mockResolvedValue(null);

    const response = await GET(
      new Request("http://localhost/api/hadefs/hadef-1?learnerId=learner-1"),
      context,
    );

    expect(response.status).toBe(401);
  });

  it("exige learnerId pour lire un Hadef", async () => {
    getAuthenticatedUserMock.mockResolvedValue({ id: "user-1" });

    const response = await GET(
      new Request("http://localhost/api/hadefs/hadef-1"),
      context,
    );

    expect(response.status).toBe(400);
    expect(getMock).not.toHaveBeenCalled();
  });

  it("retourne un Hadef accessible", async () => {
    getAuthenticatedUserMock.mockResolvedValue({ id: "user-1" });
    getMock.mockResolvedValue({ id: "hadef-1" });

    const response = await GET(
      new Request("http://localhost/api/hadefs/hadef-1?learnerId=learner-1"),
      context,
    );

    expect(response.status).toBe(200);
    expect(getMock).toHaveBeenCalledWith(
      "user-1",
      "learner-1",
      "hadef-1",
    );

    await expect(response.json()).resolves.toEqual({
      hadef: { id: "hadef-1" },
    });
  });

  it("retourne 404 si le Hadef n'existe pas", async () => {
    getAuthenticatedUserMock.mockResolvedValue({ id: "user-1" });
    getMock.mockResolvedValue(null);

    const response = await GET(
      new Request("http://localhost/api/hadefs/hadef-1?learnerId=learner-1"),
      context,
    );

    expect(response.status).toBe(404);
  });

  it("met à jour le statut d'un Hadef", async () => {
    getAuthenticatedUserMock.mockResolvedValue({ id: "user-1" });
    updateStatusMock.mockResolvedValue({
      id: "hadef-1",
      status: "paused",
    });

    const request = new Request(
      "http://localhost/api/hadefs/hadef-1?learnerId=learner-1",
      {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: "paused" }),
      },
    );

    const response = await PATCH(request, context);

    expect(response.status).toBe(200);
    expect(updateStatusMock).toHaveBeenCalledWith(
      "user-1",
      "learner-1",
      "hadef-1",
      "paused",
    );
  });

  it("refuse un corps PATCH invalide", async () => {
    getAuthenticatedUserMock.mockResolvedValue({ id: "user-1" });

    const request = new Request(
      "http://localhost/api/hadefs/hadef-1?learnerId=learner-1",
      {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: "Titre non modifiable par cette route" }),
      },
    );

    const response = await PATCH(request, context);

    expect(response.status).toBe(400);
    expect(updateStatusMock).not.toHaveBeenCalled();
  });

  it("refuse un statut non autorisé avant d'appeler le service", async () => {
    getAuthenticatedUserMock.mockResolvedValue({ id: "user-1" });

    const request = new Request(
      "http://localhost/api/hadefs/hadef-1?learnerId=learner-1",
      {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: "unknown" }),
      },
    );

    const response = await PATCH(request, context);

    expect(response.status).toBe(400);
    expect(updateStatusMock).not.toHaveBeenCalled();
  });

  it("supprime un Hadef accessible", async () => {
    getAuthenticatedUserMock.mockResolvedValue({ id: "user-1" });
    deleteMock.mockResolvedValue(undefined);

    const response = await DELETE(
      new Request(
        "http://localhost/api/hadefs/hadef-1?learnerId=learner-1",
        { method: "DELETE" },
      ),
      context,
    );

    expect(response.status).toBe(204);
    expect(deleteMock).toHaveBeenCalledWith(
      "user-1",
      "learner-1",
      "hadef-1",
    );
  });
});
