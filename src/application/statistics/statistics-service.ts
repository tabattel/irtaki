import { calculateStatistics } from "./statistics-calculator";
import { resolveStatisticsRange, type StatisticsRangeInput } from "./statistics-date-range";

import type {
  StatisticsAction,
  StatisticsStoredAction,
  StatisticsActivityRecord,
  StatisticsAyahTraceRecord,
  StatisticsGroupBy,
  StatisticsResult,
  StatisticsResultStatus,
  StatisticsTraceStatus,
} from "./statistics-types";

export type StatisticsActivityRow = {
  id: string;
  action: StatisticsStoredAction;
  adaa?: string | null;
  nachat?: string | null;
  startedAt: Date;
  endedAt: Date | null;
  durationSec: number | null;
  result: {
    status: StatisticsResultStatus;
  } | null;
};

export type StatisticsAyahTraceRow = {
  id: string;
  activityId: string;
  ayahId: number;
  status: StatisticsTraceStatus;
  recordedAt: Date | null;
  mushafPageNumber: number | null;
  activity: {
    action: StatisticsStoredAction;
    startedAt: Date;
    endedAt: Date | null;
    riwayaId: number | null;
    tariqId: number | null;
    wajhId: number | null;
    adaa?: string | null;
    nachat?: string | null;
    tikrar?: number | null;
    riwaya: { id: number; shortName: string; fullName: string } | null;
    tariq: { id: number; name: string } | null;
    wajh: { id: number; name: string } | null;
    result: {
      createdAt: Date;
    } | null;
  };
  ayah: {
    number: number;
    surahNumber: number;
    pageNumber: number;
    juz: number;
    hizb: number;
  };
};

export type StatisticsServiceDependencies = {
  learnerRepository: {
    findById(id: string, userId: string): Promise<unknown | null>;
  };
  statisticsRepository: {
    findActivitiesByLearnerIdInRange(
      learnerId: string,
      startAt: Date,
      endAt: Date,
      filters?: { riwayaId?: number; tariqId?: number; wajhId?: number },
    ): Promise<StatisticsActivityRow[]>;
    findAyahTracesByLearnerIdInRange(
      learnerId: string,
      startAt: Date,
      endAt: Date,
      filters?: { riwayaId?: number; tariqId?: number; wajhId?: number },
    ): Promise<StatisticsAyahTraceRow[]>;
  };
};

export type GetStatisticsInput = StatisticsRangeInput & {
  groupBy?: StatisticsGroupBy;
  riwayaId?: number;
  tariqId?: number;
  wajhId?: number;
};

export function createStatisticsService(
  dependencies: StatisticsServiceDependencies,
) {
  return {
    async getStatistics(
      userId: string,
      learnerId: string,
      input: GetStatisticsInput = {},
      now = new Date(),
    ): Promise<StatisticsResult> {
      if (!userId.trim()) {
        throw new Error("User id is required");
      }

      if (!learnerId.trim()) {
        throw new Error("Learner id is required");
      }

      const learner = await dependencies.learnerRepository.findById(
        learnerId,
        userId,
      );

      if (learner === null) {
        throw new Error("Learner not found");
      }

      const range = resolveStatisticsRange(input, now);

      const [activityRows, traceRows] = await Promise.all([
        dependencies.statisticsRepository.findActivitiesByLearnerIdInRange(
          learnerId,
          range.startAt,
          range.endAt,
          { riwayaId: input.riwayaId, tariqId: input.tariqId, wajhId: input.wajhId },
        ),
        dependencies.statisticsRepository.findAyahTracesByLearnerIdInRange(
          learnerId,
          range.startAt,
          range.endAt,
          { riwayaId: input.riwayaId, tariqId: input.tariqId, wajhId: input.wajhId },
        ),
      ]);

      const activities: StatisticsActivityRecord[] = activityRows.map(
        (activity) => ({
          id: activity.id,
          action: activity.action,
          adaa:
            activity.adaa === "tarteel1" ||
            activity.adaa === "tarteel2" ||
            activity.adaa === "silence"
              ? activity.adaa
              : null,
          nachat: activity.nachat ?? null,
          startedAt: activity.startedAt,
          endedAt: activity.endedAt,
          durationSec: activity.durationSec,
          resultStatus: activity.result?.status ?? null,
        }),
      );

      const traces: StatisticsAyahTraceRecord[] = traceRows.map((trace) => ({
        id: trace.id,
        activityId: trace.activityId,
        ayahId: trace.ayahId,
        status: trace.status,
        recordedAt: trace.recordedAt,
        startedAt: trace.activity.startedAt,
        endedAt: trace.activity.endedAt,
        resultCreatedAt: trace.activity.result?.createdAt ?? null,
        action: trace.activity.action,
        adaa:
          trace.activity.adaa === "tarteel1" ||
          trace.activity.adaa === "tarteel2" ||
          trace.activity.adaa === "silence"
            ? trace.activity.adaa
            : null,
        nachat: trace.activity.nachat ?? null,
        tikrar: trace.activity.tikrar ?? null,
        surahNumber: trace.ayah.surahNumber,
        ayahNumber: trace.ayah.number,
        pageNumber: trace.mushafPageNumber ?? trace.ayah.pageNumber,
        juz: trace.ayah.juz,
        // Dans les ressources importées, Ayah.hizb contient le numéro du rub'.
        rubNumber: trace.ayah.hizb,
        riwayaId: trace.activity.riwayaId ?? null,
        tariqId: trace.activity.tariqId ?? null,
        wajhId: trace.activity.wajhId ?? null,
        riwayaName: trace.activity.riwaya?.shortName ?? null,
        tariqName: trace.activity.tariq?.name ?? null,
        wajhName: trace.activity.wajh?.name ?? null,
      }));

      return calculateStatistics({
        range,
        activities,
        traces,
        groupBy: input.groupBy,
      });
    },
  };
}
