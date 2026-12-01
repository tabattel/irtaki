import { beforeEach, describe, expect, it, vi } from "vitest";

const { createReminderMock, getAuthenticatedUserMock } = vi.hoisted(() => ({
  createReminderMock: vi.fn(),
  getAuthenticatedUserMock: vi.fn(),
}));

vi.mock("@/auth/http/get-authenticated-user", () => ({
  getAuthenticatedUserFromRequest: getAuthenticatedUserMock,
}));

vi.mock("@/application/hadef/hadef-service", () => ({
  HadefService: class {
    createReminder = createReminderMock;
  },
}));

import { POST } from "./route";

const context = {
  params: Promise.resolve({ id: "hadef-1" }),
};

describe("POST /api/hadefs/[id]/reminders", () => {
  beforeEach(() => {
    createReminderMock.mockReset();
    getAuthenticatedUserMock.mockReset();
  });

  it("refuse une requête non authentifiée", async () => {
    getAuthenticatedUserMock.mockResolvedValue(null);

    const response = await POST(
      new Request("http://localhost/api/hadefs/hadef-1/reminders?learnerId=learner-1", {
        method: "POST",
        body: JSON.stringify({ timeOfDay: "08:30" }),
      }),
      context,
    );

    expect(response.status).toBe(401);
  });

  it("refuse une heure invalide", async () => {
    getAuthenticatedUserMock.mockResolvedValue({ id: "user-1" });

    const response = await POST(
      new Request("http://localhost/api/hadefs/hadef-1/reminders?learnerId=learner-1", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ timeOfDay: "25:90" }),
      }),
      context,
    );

    expect(response.status).toBe(400);
    expect(createReminderMock).not.toHaveBeenCalled();
  });

  it("refuse un jour de semaine inconnu", async () => {
    getAuthenticatedUserMock.mockResolvedValue({ id: "user-1" });

    const response = await POST(
      new Request("http://localhost/api/hadefs/hadef-1/reminders?learnerId=learner-1", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          timeOfDay: "08:30",
          weekdays: ["monday", "unknown"],
        }),
      }),
      context,
    );

    expect(response.status).toBe(400);
    expect(createReminderMock).not.toHaveBeenCalled();
  });

  it("crée un rappel pour le Hadef autorisé", async () => {
    getAuthenticatedUserMock.mockResolvedValue({ id: "user-1" });

    const reminder = { id: "reminder-1", timeOfDay: "08:30" };
    createReminderMock.mockResolvedValue(reminder);

    const input = {
      timeOfDay: "08:30",
      enabled: true,
      weekdays: ["monday", "thursday"],
      channel: "in_app",
      message: "Réviser",
    };

    const response = await POST(
      new Request("http://localhost/api/hadefs/hadef-1/reminders?learnerId=learner-1", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(input),
      }),
      context,
    );

    expect(response.status).toBe(201);
    expect(createReminderMock).toHaveBeenCalledWith(
      "user-1",
      "learner-1",
      "hadef-1",
      input,
    );

    await expect(response.json()).resolves.toEqual({ reminder });
  });

  it("refuse un JSON mal formé", async () => {
    getAuthenticatedUserMock.mockResolvedValue({ id: "user-1" });

    const response = await POST(
      new Request("http://localhost/api/hadefs/hadef-1/reminders?learnerId=learner-1", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{invalid",
      }),
      context,
    );

    expect(response.status).toBe(400);
    expect(createReminderMock).not.toHaveBeenCalled();
  });
});
