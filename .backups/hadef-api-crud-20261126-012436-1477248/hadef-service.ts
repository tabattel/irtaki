import {
  HadefProgressRepository,
  HadefRepository,
  LearnerRepository,
} from "@irtaki/persistence";

import type {
  CreateHadefInput,
  HadefProgressSyncResult,
  HadefStatus,
  HadefWeekday,
} from "@irtaki/persistence";

export type CreateHadefReminderInput = {
  timeOfDay: string;
  enabled?: boolean;
  weekdays?: HadefWeekday[];
  channel?: "in_app" | "push";
  message?: string | null;
};

const VALID_HADEF_STATUSES: readonly HadefStatus[] = [
  "draft",
  "active",
  "paused",
  "completed",
  "cancelled",
  "archived",
];

export class HadefService {
  constructor(
    private readonly hadefRepository = new HadefRepository(),
    private readonly progressRepository = new HadefProgressRepository(),
    private readonly learnerRepository = new LearnerRepository(),
  ) {}

  private async assertLearnerAccess(
    userId: string,
    learnerId: string,
  ): Promise<void> {
    if (typeof userId !== "string" || userId.trim().length === 0) {
      throw new Error("User id is required");
    }

    if (typeof learnerId !== "string" || learnerId.trim().length === 0) {
      throw new Error("Learner not found");
    }

    const learner = await this.learnerRepository.findById(
      learnerId,
      userId,
    );

    if (!learner) {
      throw new Error("Learner not found");
    }
  }

  private async assertHadefAccess(
    userId: string,
    learnerId: string,
    hadefId: string,
  ): Promise<void> {
    await this.assertLearnerAccess(userId, learnerId);

    if (typeof hadefId !== "string" || hadefId.trim().length === 0) {
      throw new Error("Hadef id is required");
    }

    const hadef = await this.hadefRepository.findById(
      hadefId,
      learnerId,
    );

    if (!hadef) {
      throw new Error("Hadef not found");
    }
  }

  async create(
    userId: string,
    input: CreateHadefInput,
  ) {
    await this.assertLearnerAccess(userId, input.learnerId);

    return this.hadefRepository.create(input);
  }

  async list(
    userId: string,
    learnerId: string,
  ) {
    await this.assertLearnerAccess(userId, learnerId);

    return this.hadefRepository.findManyByLearnerId(learnerId);
  }

  async get(
    userId: string,
    learnerId: string,
    hadefId: string,
  ) {
    await this.assertLearnerAccess(userId, learnerId);

    if (typeof hadefId !== "string" || hadefId.trim().length === 0) {
      throw new Error("Hadef id is required");
    }

    return this.hadefRepository.findById(hadefId, learnerId);
  }

  async updateStatus(
    userId: string,
    learnerId: string,
    hadefId: string,
    status: HadefStatus,
  ) {
    if (
      !(VALID_HADEF_STATUSES as readonly string[]).includes(status)
    ) {
      throw new Error("Invalid Hadef status");
    }

    await this.assertHadefAccess(userId, learnerId, hadefId);

    return this.hadefRepository.updateStatus(
      hadefId,
      learnerId,
      status,
    );
  }

  async delete(
    userId: string,
    learnerId: string,
    hadefId: string,
  ): Promise<void> {
    await this.assertHadefAccess(userId, learnerId, hadefId);

    const deleted = await this.hadefRepository.delete(
      hadefId,
      learnerId,
    );

    if (!deleted) {
      throw new Error("Hadef not found");
    }
  }

  async synchronizeProgress(
    userId: string,
    learnerId: string,
    hadefId: string,
  ): Promise<HadefProgressSyncResult> {
    await this.assertHadefAccess(userId, learnerId, hadefId);

    return this.progressRepository.synchronize(
      hadefId,
      learnerId,
    );
  }

  async getGlobalSummary(
    userId: string,
    learnerId: string,
    hadefId: string,
  ) {
    await this.assertHadefAccess(userId, learnerId, hadefId);

    return this.progressRepository.getGlobalSummary(
      hadefId,
      learnerId,
    );
  }

  async getDailyEvidence(
    userId: string,
    learnerId: string,
    hadefId: string,
    from: Date,
    to: Date,
  ) {
    if (
      !(from instanceof Date) ||
      !(to instanceof Date) ||
      Number.isNaN(from.getTime()) ||
      Number.isNaN(to.getTime()) ||
      from >= to
    ) {
      throw new Error("Invalid Hadef daily evidence date range");
    }

    await this.assertHadefAccess(userId, learnerId, hadefId);

    return this.progressRepository.findDailyEvidence(
      hadefId,
      learnerId,
      from,
      to,
    );
  }

  async createReminder(
    userId: string,
    learnerId: string,
    hadefId: string,
    input: CreateHadefReminderInput,
  ) {
    await this.assertHadefAccess(userId, learnerId, hadefId);

    return this.hadefRepository.createReminder(
      hadefId,
      learnerId,
      input,
    );
  }
}
