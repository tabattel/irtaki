import { beforeEach, describe, expect, it, vi } from "vitest";

import { HadefService, type CreateHadefReminderInput } from "./hadef-service";

import type {
  CreateHadefInput,
  HadefStatus,
} from "@irtaki/persistence";

const baseInput: CreateHadefInput = {
  learnerId: "learner-1",
  title: "Mémoriser une sélection",
  nachat: "memorize",
  allowRepeatedContent: false,
  startDate: new Date("2026-11-26T00:00:00.000Z"),
  target: {
    scope: "ayah_range",
    startValue: "1",
    endValue: "3",
    ayahIds: [1, 2, 3],
  },
};

function createDependencies() {
  return {
    hadefRepository: {
      create: vi.fn(),
      findById: vi.fn(),
      findManyByLearnerId: vi.fn(),
      updateStatus: vi.fn(),
      delete: vi.fn(),
      createReminder: vi.fn(),
    },
    progressRepository: {
      synchronize: vi.fn(),
      findDailyEvidence: vi.fn(),
      getGlobalSummary: vi.fn(),
    },
    learnerRepository: {
      findById: vi.fn(),
    },
  };
}

describe("HadefService", () => {
  let dependencies: ReturnType<typeof createDependencies>;
  let service: HadefService;

  beforeEach(() => {
    dependencies = createDependencies();

    service = new HadefService(
      dependencies.hadefRepository as never,
      dependencies.progressRepository as never,
      dependencies.learnerRepository as never,
    );

    dependencies.learnerRepository.findById.mockResolvedValue({
      id: "learner-1",
      userId: "user-1",
    });
  });

  it("crée un Hadef uniquement après vérification du propriétaire du Learner", async () => {
    const created = {
      id: "hadef-1",
      learnerId: "learner-1",
    };

    dependencies.hadefRepository.create.mockResolvedValue(created);

    const result = await service.create("user-1", baseInput);

    expect(
      dependencies.learnerRepository.findById,
    ).toHaveBeenCalledWith("learner-1", "user-1");

    expect(
      dependencies.hadefRepository.create,
    ).toHaveBeenCalledWith(baseInput);

    expect(result).toEqual(created);
  });

  it("refuse de créer un Hadef pour un Learner appartenant à un autre compte", async () => {
    dependencies.learnerRepository.findById.mockResolvedValue(null);

    await expect(
      service.create("user-2", baseInput),
    ).rejects.toThrow("Learner not found");

    expect(
      dependencies.hadefRepository.create,
    ).not.toHaveBeenCalled();
  });

  it("refuse un identifiant de compte vide", async () => {
    await expect(
      service.create(" ", baseInput),
    ).rejects.toThrow("User id is required");

    expect(
      dependencies.hadefRepository.create,
    ).not.toHaveBeenCalled();
  });

  it("liste les Hadef du Learner après contrôle d'accès", async () => {
    const hadefs = [{ id: "hadef-1" }];

    dependencies.hadefRepository.findManyByLearnerId.mockResolvedValue(
      hadefs,
    );

    const result = await service.list("user-1", "learner-1");

    expect(
      dependencies.learnerRepository.findById,
    ).toHaveBeenCalledWith("learner-1", "user-1");

    expect(
      dependencies.hadefRepository.findManyByLearnerId,
    ).toHaveBeenCalledWith("learner-1");

    expect(result).toEqual(hadefs);
  });

  it("récupère un Hadef appartenant au Learner autorisé", async () => {
    const hadef = { id: "hadef-1", learnerId: "learner-1" };

    dependencies.hadefRepository.findById.mockResolvedValue(hadef);

    const result = await service.get(
      "user-1",
      "learner-1",
      "hadef-1",
    );

    expect(
      dependencies.hadefRepository.findById,
    ).toHaveBeenCalledWith("hadef-1", "learner-1");

    expect(result).toEqual(hadef);
  });

  it("retourne null si le Hadef demandé n'existe pas", async () => {
    dependencies.hadefRepository.findById.mockResolvedValue(null);

    const result = await service.get(
      "user-1",
      "learner-1",
      "missing-hadef",
    );

    expect(result).toBeNull();
  });

  it("refuse les Hadef d'un Learner non autorisé", async () => {
    dependencies.learnerRepository.findById.mockResolvedValue(null);

    await expect(
      service.get("user-2", "learner-1", "hadef-1"),
    ).rejects.toThrow("Learner not found");

    expect(
      dependencies.hadefRepository.findById,
    ).not.toHaveBeenCalled();
  });

  it("met à jour le statut après vérification du Hadef", async () => {
    const hadef = { id: "hadef-1", learnerId: "learner-1" };
    const updated = { ...hadef, status: "paused" };

    dependencies.hadefRepository.findById.mockResolvedValue(hadef);
    dependencies.hadefRepository.updateStatus.mockResolvedValue(updated);

    const result = await service.updateStatus(
      "user-1",
      "learner-1",
      "hadef-1",
      "paused",
    );

    expect(
      dependencies.hadefRepository.updateStatus,
    ).toHaveBeenCalledWith("hadef-1", "learner-1", "paused");

    expect(result).toEqual(updated);
  });

  it("refuse un statut inconnu", async () => {
    await expect(
      service.updateStatus(
        "user-1",
        "learner-1",
        "hadef-1",
        "unknown" as HadefStatus,
      ),
    ).rejects.toThrow("Invalid Hadef status");

    expect(
      dependencies.hadefRepository.updateStatus,
    ).not.toHaveBeenCalled();
  });

  it("refuse de modifier un Hadef absent ou appartenant à un autre Learner", async () => {
    dependencies.hadefRepository.findById.mockResolvedValue(null);

    await expect(
      service.updateStatus(
        "user-1",
        "learner-1",
        "hadef-2",
        "paused",
      ),
    ).rejects.toThrow("Hadef not found");

    expect(
      dependencies.hadefRepository.updateStatus,
    ).not.toHaveBeenCalled();
  });

  it("supprime un Hadef après vérification de son accès", async () => {
    dependencies.hadefRepository.findById.mockResolvedValue({
      id: "hadef-1",
      learnerId: "learner-1",
    });

    dependencies.hadefRepository.delete.mockResolvedValue(true);

    await expect(
      service.delete("user-1", "learner-1", "hadef-1"),
    ).resolves.toBeUndefined();

    expect(
      dependencies.hadefRepository.delete,
    ).toHaveBeenCalledWith("hadef-1", "learner-1");
  });

  it("signale un Hadef absent pendant la suppression", async () => {
    dependencies.hadefRepository.findById.mockResolvedValue({
      id: "hadef-1",
      learnerId: "learner-1",
    });

    dependencies.hadefRepository.delete.mockResolvedValue(false);

    await expect(
      service.delete("user-1", "learner-1", "hadef-1"),
    ).rejects.toThrow("Hadef not found");
  });

  it("synchronise la progression uniquement pour un Hadef accessible", async () => {
    dependencies.hadefRepository.findById.mockResolvedValue({
      id: "hadef-1",
      learnerId: "learner-1",
    });

    const syncResult = {
      hadefId: "hadef-1",
      targetAyahCount: 10,
      completedUniqueAyahCount: 3,
      importedActivityAyahCount: 3,
      newUniqueAyahCount: 3,
      globalPercent: 30,
      completed: false,
    };

    dependencies.progressRepository.synchronize.mockResolvedValue(
      syncResult,
    );

    const result = await service.synchronizeProgress(
      "user-1",
      "learner-1",
      "hadef-1",
    );

    expect(
      dependencies.progressRepository.synchronize,
    ).toHaveBeenCalledWith("hadef-1", "learner-1");

    expect(result).toEqual(syncResult);
  });

  it("ne synchronise pas la progression d'un Hadef inaccessible", async () => {
    dependencies.learnerRepository.findById.mockResolvedValue(null);

    await expect(
      service.synchronizeProgress(
        "user-2",
        "learner-1",
        "hadef-1",
      ),
    ).rejects.toThrow("Learner not found");

    expect(
      dependencies.progressRepository.synchronize,
    ).not.toHaveBeenCalled();
  });

  it("récupère le résumé global après contrôle d'accès", async () => {
    dependencies.hadefRepository.findById.mockResolvedValue({
      id: "hadef-1",
      learnerId: "learner-1",
    });

    const summary = {
      hadefId: "hadef-1",
      status: "active",
      targetAyahCount: 10,
      completedUniqueAyahCount: 4,
      globalPercent: 40,
      completed: false,
    };

    dependencies.progressRepository.getGlobalSummary.mockResolvedValue(
      summary,
    );

    const result = await service.getGlobalSummary(
      "user-1",
      "learner-1",
      "hadef-1",
    );

    expect(
      dependencies.progressRepository.getGlobalSummary,
    ).toHaveBeenCalledWith("hadef-1", "learner-1");

    expect(result).toEqual(summary);
  });

  it("récupère les preuves journalières sur une plage valide", async () => {
    dependencies.hadefRepository.findById.mockResolvedValue({
      id: "hadef-1",
      learnerId: "learner-1",
    });

    const from = new Date("2026-11-26T00:00:00.000Z");
    const to = new Date("2026-11-27T00:00:00.000Z");
    const evidence = [{ ayahId: 1 }];

    dependencies.progressRepository.findDailyEvidence.mockResolvedValue(
      evidence,
    );

    const result = await service.getDailyEvidence(
      "user-1",
      "learner-1",
      "hadef-1",
      from,
      to,
    );

    expect(
      dependencies.progressRepository.findDailyEvidence,
    ).toHaveBeenCalledWith("hadef-1", "learner-1", from, to);

    expect(result).toEqual(evidence);
  });

  it("refuse une plage journalière invalide avant tout accès aux repositories", async () => {
    const from = new Date("2026-11-27T00:00:00.000Z");
    const to = new Date("2026-11-26T00:00:00.000Z");

    await expect(
      service.getDailyEvidence(
        "user-1",
        "learner-1",
        "hadef-1",
        from,
        to,
      ),
    ).rejects.toThrow("Invalid Hadef daily evidence date range");

    expect(
      dependencies.learnerRepository.findById,
    ).not.toHaveBeenCalled();

    expect(
      dependencies.progressRepository.findDailyEvidence,
    ).not.toHaveBeenCalled();
  });

  it("crée un rappel uniquement pour un Hadef accessible", async () => {
    dependencies.hadefRepository.findById.mockResolvedValue({
      id: "hadef-1",
      learnerId: "learner-1",
    });

    const reminderInput: CreateHadefReminderInput = {
      timeOfDay: "08:30",
      enabled: true,
      weekdays: ["monday", "thursday"],
      channel: "in_app",
    };

    const reminder = { id: "reminder-1", ...reminderInput };

    dependencies.hadefRepository.createReminder.mockResolvedValue(
      reminder,
    );

    const result = await service.createReminder(
      "user-1",
      "learner-1",
      "hadef-1",
      reminderInput,
    );

    expect(
      dependencies.hadefRepository.createReminder,
    ).toHaveBeenCalledWith(
      "hadef-1",
      "learner-1",
      reminderInput,
    );

    expect(result).toEqual(reminder);
  });
});
