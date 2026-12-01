import type { LearningGoalAction } from "../types";

export type ActivityHistoryTrace = {
  activityId: string;
  ayahId: number;
  status: string;
  recordedAt: Date | null;
  startedAt: Date;
  endedAt: Date | null;
  resultCreatedAt: Date | null;
  action: LearningGoalAction;
  ayahNumber: number;
  surahNumber: number;
  pageNumber: number;
  tikrar?: number | null;
  adaa?: string | null;
  nachat?: string | null;
  durationSec?: number | null;
  mushafMode?: string | null;
  lineNumbers?: number[];
  pageLineCount?: number | null;
  riwayaId?: number | null;
  tariqId?: number | null;
  riwayaShortName?: string | null;
  riwayaFullName?: string | null;
  tariqName?: string | null;
  wajhId?: number | null;
  wajhName?: string | null;
};

export type GetActivityHistoryDependencies = {
  learnerRepository: {
    findById(id: string, userId: string): Promise<unknown | null>;
  };
  activityAyahTraceRepository: {
    findHistoryByLearnerId(learnerId: string): Promise<ActivityHistoryTrace[]>;
  };
};

export async function getActivityHistory(
  userId: string,
  learnerId: string,
  dependencies: GetActivityHistoryDependencies,
) {
  if (!userId.trim()) throw new Error("User id is required");
  if (!learnerId.trim()) throw new Error("Learner id is required");

  const learner = await dependencies.learnerRepository.findById(
    learnerId,
    userId,
  );

  if (learner === null) throw new Error("Learner not found");

  const traces =
    await dependencies.activityAyahTraceRepository.findHistoryByLearnerId(
      learnerId,
    );

  return {
    learnerId,
    records: traces.map((trace) => ({
      activityId: trace.activityId,
      ayahId: trace.ayahId,
      status: trace.status,
      action: trace.action,
      ayahNumber: trace.ayahNumber,
      surahNumber: trace.surahNumber,
      pageNumber: trace.pageNumber,
        adaa: trace.adaa ?? null,
        nachat: trace.nachat ?? null,
        durationSec: trace.durationSec ?? null,
        mushafMode: trace.mushafMode ?? null,
        tikrar: trace.tikrar ?? null,
        endedAt: trace.endedAt?.toISOString() ?? null,
      ...(trace.lineNumbers !== undefined
        ? { lineNumbers: trace.lineNumbers }
        : {}),
      ...(trace.pageLineCount !== undefined
        ? { pageLineCount: trace.pageLineCount }
        : {}),
      occurredAt: (
        trace.recordedAt ??
        trace.endedAt ??
        trace.resultCreatedAt ??
        trace.startedAt
      ).toISOString(),
      startedAt: trace.startedAt.toISOString(),
      riwayaId: trace.riwayaId ?? null,
      tariqId: trace.tariqId ?? null,
      riwayaShortName: trace.riwayaShortName ?? null,
      riwayaFullName: trace.riwayaFullName ?? null,
      tariqName: trace.tariqName ?? null,
      ...(trace.wajhId !== undefined
        ? { wajhId: trace.wajhId }
        : {}),
      ...(trace.wajhName !== undefined
        ? { wajhName: trace.wajhName }
        : {}),
    })),
  };
}
