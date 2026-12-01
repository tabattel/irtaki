import { isGoalActiveAt } from "../goal-scheduler";
import type { LearningGoal, LearningGoalStatus } from "../types";

export type StartActivityInput = {
  learnerId: string;
  goalId?: string;
  action: LearningGoal["action"];
  startedAt: Date;
  endedAt?: Date;
  durationSec?: number;
  notes?: string;
  nachat?: string;
  riwayaId?: number;
  adaa?: "tarteel1" | "tarteel2" | "silence";
  tariqId?: number;
  wajhId?: number;
};

type GoalRecord = LearningGoal & {
  action: LearningGoal["action"];
};

export type StartActivityDependencies = {
  learnerRepository: {
    findById(id: string, userId: string): Promise<unknown | null>;
  };

  goalRepository: {
    findById(id: string, learnerId: string): Promise<GoalRecord | null>;
  };

  activityRepository: {
    create(input: StartActivityInput): Promise<unknown>;
  };
};

function validateDates(startedAt: Date, endedAt: Date | undefined): void {
  if (Number.isNaN(startedAt.getTime())) {
    throw new Error("Activity startedAt is invalid");
  }

  if (
    endedAt !== undefined &&
    (Number.isNaN(endedAt.getTime()) || endedAt < startedAt)
  ) {
    throw new Error("Activity endedAt must be after startedAt");
  }
}

function validateDuration(durationSec: number | undefined): void {
  if (
    durationSec !== undefined &&
    (!Number.isInteger(durationSec) || durationSec < 0)
  ) {
    throw new Error("Activity durationSec must be zero or greater");
  }
}

export async function startActivity(
  userId: string,
  input: StartActivityInput,
  dependencies: StartActivityDependencies,
): Promise<unknown> {
  if (input.learnerId.trim().length === 0) {
    throw new Error("Learner id is required");
  }

  validateDates(input.startedAt, input.endedAt);
  validateDuration(input.durationSec);

  if (
    input.adaa !== undefined &&
    input.adaa !== "tarteel1" &&
    input.adaa !== "tarteel2" &&
    input.adaa !== "silence"
  ) {
    throw new Error("Activity adaa must be tarteel1, tarteel2 or silence");
  }

  const learner = await dependencies.learnerRepository.findById(
    input.learnerId,
    userId,
  );

  if (learner === null) {
    throw new Error("Learner not found");
  }

  if (input.goalId === undefined) {
    if (
      !Number.isInteger(input.riwayaId) ||
      input.riwayaId === undefined ||
      input.riwayaId <= 0
    ) {
      throw new Error("Activity riwayaId is required and must be a positive integer");
    }

    return dependencies.activityRepository.create(input);
  }

  const goal = await dependencies.goalRepository.findById(
    input.goalId,
    input.learnerId,
  );

  if (goal === null) {
    throw new Error("Goal not found");
  }

  if (!isGoalActiveAt(goal, input.startedAt)) {
    throw new Error("Goal is not active");
  }

  const sameReadingAction =
    (goal.action === "read" || goal.action === "qiraa") &&
    (input.action === "read" || input.action === "qiraa");

  if (goal.action !== input.action && !sameReadingAction) {
    throw new Error("Activity action does not match goal action");
  }

  const goalRiwayaId = goal.riwayaId;

  if (
    goalRiwayaId == null &&
    (!Number.isInteger(input.riwayaId) ||
      input.riwayaId === undefined ||
      input.riwayaId <= 0)
  ) {
    throw new Error("Activity riwayaId is required for a goal without riwaya");
  }

  if (
    goalRiwayaId != null &&
    input.riwayaId !== undefined &&
    input.riwayaId !== goalRiwayaId
  ) {
    throw new Error("Activity riwayaId does not match goal riwayaId");
  }

  const riwayaId = goalRiwayaId ?? input.riwayaId;

  if (
    !Number.isInteger(riwayaId) ||
    riwayaId === undefined ||
    riwayaId <= 0
  ) {
    throw new Error("Activity riwayaId is required and must be a positive integer");
  }

  return dependencies.activityRepository.create({
    ...input,
    riwayaId,
  });
}
