import { prisma } from "../client/prisma";

export type ActivityTraceStatus =
  "started" | "completed" | "partial" | "failed" | "skipped";

export type TrackedActivityAction =
  | "read"
  | "listen"
  | "recite"
  | "memorize"
  | "revise"
  | "tajwid"
  | "tadabbur"
  | "talkin"
  | "tathbit"
  | "qiraa"
  | "khatma"
  | "tahajjud"
  | "tarteel1"
  | "tarteel2";

export class ActivityAyahTraceRepository {
  async findUnknownAyahIds(ayahIds: number[]): Promise<number[]> {
    const uniqueIds = [...new Set(ayahIds)];

    if (uniqueIds.length === 0) return [];

    const existing = await prisma.ayah.findMany({
      where: { id: { in: uniqueIds } },
      select: { id: true },
    });

    const existingIds = new Set(existing.map((ayah) => ayah.id));

    return uniqueIds.filter((id) => !existingIds.has(id));
  }

  async createForActivity(input: {
    activityId: string;
    ayahIds: number[];
    status?: ActivityTraceStatus;
    recordedAt?: Date | null;
    lineNumbersByAyah?: Record<string, number[]>;
    pageLineCount?: number;
    pageNumber?: number;
  }): Promise<number> {
    const ayahIds = [...new Set(input.ayahIds)];

    if (ayahIds.length === 0) return 0;

    const hasAnyPageMetadata =
      input.lineNumbersByAyah !== undefined ||
      input.pageLineCount !== undefined ||
      input.pageNumber !== undefined;

    if (hasAnyPageMetadata) {
      if (
        input.lineNumbersByAyah === undefined ||
        !Number.isInteger(input.pageLineCount) ||
        (input.pageLineCount ?? 0) < 1 ||
        !Number.isInteger(input.pageNumber) ||
        (input.pageNumber ?? 0) < 1 ||
        ayahIds.some(
          (ayahId) =>
            !Array.isArray(input.lineNumbersByAyah?.[String(ayahId)]),
        )
      ) {
        throw new Error("Invalid page line metadata");
      }
    }

    const result = await prisma.activityAyahTrace.createMany({
      data: ayahIds.map((ayahId) => ({
        activityId: input.activityId,
        ayahId,
        status: input.status ?? "started",
        recordedAt: input.recordedAt ?? null,
        ...(hasAnyPageMetadata
          ? {
              lineNumbers: input.lineNumbersByAyah![String(ayahId)],
              pageLineCount: input.pageLineCount!,
              mushafPageNumber: input.pageNumber!,
            }
          : {}),
      })),
      skipDuplicates: true,
    });

    // Une trace déjà existante est ignorée par createMany.
    // On actualise donc ses métadonnées sans modifier son statut.
    if (hasAnyPageMetadata) {
      await Promise.all(
        ayahIds.map((ayahId) =>
          prisma.activityAyahTrace.updateMany({
            where: {
              activityId: input.activityId,
              ayahId,
            },
            data: {
              lineNumbers: input.lineNumbersByAyah![String(ayahId)],
              pageLineCount: input.pageLineCount!,
              mushafPageNumber: input.pageNumber!,
            },
          }),
        ),
      );
    }

    return result.count;
  }

  async findManyByLearnerId(learnerId: string, action?: TrackedActivityAction) {
    return prisma.activityAyahTrace.findMany({
      where: {
        activity: {
          is: {
            learnerId,
            ...(action ? { action } : {}),
          },
        },
      },
      select: {
        id: true,
        activityId: true,
        ayahId: true,
        status: true,
        recordedAt: true,
        createdAt: true,
        activity: {
          select: {
            action: true,
            startedAt: true,
            endedAt: true,
          },
        },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
  }

  async updateStatusesByActivityId(
    activityId: string,
    status: ActivityTraceStatus,
    recordedAt: Date,
  ): Promise<number> {
    const result = await prisma.activityAyahTrace.updateMany({
      where: { activityId },
      data: { status, recordedAt },
    });

    return result.count;
  }

  async findCompletedByLearnerIdForSurah(
    learnerId: string,
    surahNumber: number,
  ) {
    const traces = await prisma.activityAyahTrace.findMany({
      where: {
        activity: {
          is: {
            learnerId,
          },
        },
        ayah: {
          is: {
            surahNumber,
          },
        },
        OR: [
          {
            status: {
              in: ["completed", "partial"],
            },
          },
          {
            activity: {
              is: {
                result: {
                  is: {
                    status: {
                      in: ["completed", "partial"],
                    },
                  },
                },
              },
            },
          },
        ],
      },
      select: {
        activityId: true,
        ayahId: true,
        recordedAt: true,
        activity: {
          select: {
            action: true,
            startedAt: true,
            endedAt: true,
            result: {
              select: {
                createdAt: true,
              },
            },
          },
        },
        ayah: {
          select: {
            number: true,
            pageNumber: true,
          },
        },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });

    return traces.map((trace) => ({
      activityId: trace.activityId,
      ayahId: trace.ayahId,
      ayahNumber: trace.ayah.number,
      pageNumber: trace.ayah.pageNumber,
      action: trace.activity.action,
      recordedAt: trace.recordedAt,
      startedAt: trace.activity.startedAt,
      endedAt: trace.activity.endedAt,
      resultCreatedAt: trace.activity.result?.createdAt ?? null,
    }));
  }

  async findHistoryByLearnerId(learnerId: string) {
    const traces = await prisma.activityAyahTrace.findMany({
      where: {
        activity: {
          is: {
            learnerId,
          },
        },
      },
      select: {
        activityId: true,
        ayahId: true,
        status: true,
        recordedAt: true,
        lineNumbers: true,
        pageLineCount: true,
        mushafPageNumber: true,
        activity: {
          select: {
            action: true,
            startedAt: true,
            endedAt: true,
            riwayaId: true,
            tariqId: true,
            wajhId: true,
            adaa: true,
            nachat: true,
            durationSec: true,
            mushafMode: true,
            tikrar: true,
            result: {
              select: {
                createdAt: true,
              },
            },
            riwaya: {
              select: {
                shortName: true,
                fullName: true,
              },
            },
            tariq: {
              select: {
                name: true,
              },
            },
            wajh: {
              select: {
                name: true,
              },
            },
          },
        },
        ayah: {
          select: {
            number: true,
            surahNumber: true,
            pageNumber: true,
          },
        },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });

    return traces.map((trace) => ({
      activityId: trace.activityId,
      ayahId: trace.ayahId,
      status: trace.status,
      recordedAt: trace.recordedAt,
      startedAt: trace.activity.startedAt,
      endedAt: trace.activity.endedAt,
      resultCreatedAt: trace.activity.result?.createdAt ?? null,
      action: trace.activity.action,
      ayahNumber: trace.ayah.number,
      surahNumber: trace.ayah.surahNumber,
      pageNumber: trace.mushafPageNumber ?? trace.ayah.pageNumber,
      lineNumbers: trace.lineNumbers,
      pageLineCount: trace.pageLineCount,
          riwayaId: trace.activity.riwayaId,
      tariqId: trace.activity.tariqId,
      riwayaShortName: trace.activity.riwaya?.shortName ?? null,
      riwayaFullName: trace.activity.riwaya?.fullName ?? null,
      tariqName: trace.activity.tariq?.name ?? null,
      wajhId: trace.activity.wajhId,
      wajhName: trace.activity.wajh?.name ?? null,
      adaa: trace.activity.adaa ?? null,
      nachat: trace.activity.nachat ?? null,
      durationSec: trace.activity.durationSec ?? null,
      mushafMode: trace.activity.mushafMode ?? null,
      tikrar: trace.activity.tikrar ?? null,
}));
  }
}
