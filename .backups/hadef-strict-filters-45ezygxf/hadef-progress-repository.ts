import { prisma } from "../client/prisma";

export type HadefProgressSyncResult = {
  hadefId: string;
  targetAyahCount: number;
  completedUniqueAyahCount: number;
  importedActivityAyahCount: number;
  newUniqueAyahCount: number;
  globalPercent: number;
  completed: boolean;
};

export class HadefProgressRepository {
  /**
   * Importe de façon idempotente les traces completed et partial
   * qui correspondent strictement au Hadef.
   *
   * HadefActivityAyah conserve les réalisations répétées.
   * HadefAyahProgress ne conserve qu'une ligne par ayah globale.
   */
  async synchronize(
    hadefId: string,
    learnerId: string,
  ): Promise<HadefProgressSyncResult> {
    if (!hadefId.trim()) throw new Error("Hadef id is required");
    if (!learnerId.trim()) throw new Error("Learner id is required");

    return prisma.$transaction(async (tx) => {
      const hadef = await tx.hadef.findFirst({
        where: { id: hadefId, learnerId },
        select: {
          id: true,
          learnerId: true,
          nachat: true,
          adaa: true,
          riwayaId: true,
          tariqId: true,
          wajhId: true,
          allowRepeatedContent: true,
          status: true,
          startDate: true,
          endDate: true,
        },
      });

      if (!hadef) throw new Error("Hadef not found");

      const targets = await tx.hadefTarget.findMany({
        where: { hadefId },
        select: {
          ayahs: {
            select: { ayahId: true },
          },
        },
      });

      const targetAyahIds = [
        ...new Set(targets.flatMap((target) =>
          target.ayahs.map((ayah) => ayah.ayahId),
        )),
      ];

      if (targetAyahIds.length === 0) {
        throw new Error("Hadef target has no ayahs");
      }

      const existingProgress = await tx.hadefAyahProgress.findMany({
        where: {
          hadefId,
          ayahId: { in: targetAyahIds },
        },
        select: { ayahId: true },
      });

      const alreadyCompleted = new Set(
        existingProgress.map((item) => item.ayahId),
      );

      const currentUniqueCount = alreadyCompleted.size;

      const currentGlobalPercent = Math.min(
        100,
        Math.round(
          (currentUniqueCount / targetAyahIds.length) * 10000,
        ) / 100,
      );

      // Seul un objectif actif peut recevoir de nouvelles réalisations.
      if (hadef.status !== "active") {
        return {
          hadefId,
          targetAyahCount: targetAyahIds.length,
          completedUniqueAyahCount: currentUniqueCount,
          importedActivityAyahCount: 0,
          newUniqueAyahCount: 0,
          globalPercent: currentGlobalPercent,
          completed: currentUniqueCount >= targetAyahIds.length,
        };
      }

      // Les dates sont inclusives au niveau du Hadef.
      const startAt = new Date(Date.UTC(
        hadef.startDate.getUTCFullYear(),
        hadef.startDate.getUTCMonth(),
        hadef.startDate.getUTCDate(),
      ));

      const endAtExclusive = hadef.endDate === null
        ? null
        : new Date(Date.UTC(
            hadef.endDate.getUTCFullYear(),
            hadef.endDate.getUTCMonth(),
            hadef.endDate.getUTCDate() + 1,
          ));

      // Les critères facultatifs deviennent des conditions strictes
      // dès qu'ils sont renseignés.
      const activityWhere = {
        learnerId,
        startedAt: {
          gte: startAt,
          ...(endAtExclusive !== null ? { lt: endAtExclusive } : {}),
        },
        // read et qiraa désignent le même Nachat.
        nachat:
          hadef.nachat === "qiraa"
            ? { in: ["qiraa", "read"] }
            : hadef.nachat,
        ...(hadef.adaa === "silence"
          ? { adaa: { in: ["silence", "silent", "samet"] } }
          : hadef.adaa !== null
            ? { adaa: hadef.adaa }
            : {}),
        ...(hadef.riwayaId !== null
          ? { riwayaId: hadef.riwayaId }
          : {}),
        ...(hadef.tariqId !== null
          ? { tariqId: hadef.tariqId }
          : {}),
        ...(hadef.wajhId !== null
          ? { wajhId: hadef.wajhId }
          : {}),
      };

      const traces = await tx.activityAyahTrace.findMany({
        where: {
          ayahId: { in: targetAyahIds },
          status: { in: ["completed", "partial"] },
          activity: {
            is: activityWhere,
          },
        },
        select: {
          id: true,
          ayahId: true,
          status: true,
          recordedAt: true,
          activity: {
            select: {
              startedAt: true,
              endedAt: true,
            },
          },
        },
      });

      const orderedTraces = traces
        .map((trace) => ({
          ...trace,
          effectiveRecordedAt:
            trace.recordedAt ??
            trace.activity.endedAt ??
            trace.activity.startedAt,
        }))
        .sort(
          (a, b) =>
            a.effectiveRecordedAt.getTime() -
            b.effectiveRecordedAt.getTime(),
        );

      const eventsToInsert: Array<{
        hadefId: string;
        activityAyahTraceId: string;
        ayahId: number;
        recordedAt: Date;
        evidenceStatus: "completed" | "partial";
      }> = [];

      const firstRecordedByAyah = new Map<number, Date>();
      const seenInCurrentBatch = new Set<number>();

      for (const trace of orderedTraces) {
        // Si les répétitions sont refusées, une ayah déjà validée
        // ne rapporte plus de progression quotidienne à cet objectif.
        if (
          !hadef.allowRepeatedContent &&
          (
            alreadyCompleted.has(trace.ayahId) ||
            seenInCurrentBatch.has(trace.ayahId)
          )
        ) {
          continue;
        }

        seenInCurrentBatch.add(trace.ayahId);

        eventsToInsert.push({
          hadefId,
          activityAyahTraceId: trace.id,
          ayahId: trace.ayahId,
          recordedAt: trace.effectiveRecordedAt,
          evidenceStatus:
            trace.status === "partial" ? "partial" : "completed",
        });

        if (
          !alreadyCompleted.has(trace.ayahId) &&
          !firstRecordedByAyah.has(trace.ayahId)
        ) {
          firstRecordedByAyah.set(
            trace.ayahId,
            trace.effectiveRecordedAt,
          );
        }
      }

      let importedActivityAyahCount = 0;

      if (eventsToInsert.length > 0) {
        const inserted = await tx.hadefActivityAyah.createMany({
          data: eventsToInsert,
          skipDuplicates: true,
        });

        importedActivityAyahCount = inserted.count;
      }

      const progressToInsert = [...firstRecordedByAyah.entries()].map(
        ([ayahId, firstRecordedAt]) => ({
          hadefId,
          ayahId,
          firstRecordedAt,
        }),
      );

      let newUniqueAyahCount = 0;

      if (progressToInsert.length > 0) {
        const inserted = await tx.hadefAyahProgress.createMany({
          data: progressToInsert,
          skipDuplicates: true,
        });

        newUniqueAyahCount = inserted.count;
      }

      const completedAyahs = await tx.hadefAyahProgress.findMany({
        where: {
          hadefId,
          ayahId: { in: targetAyahIds },
        },
        select: { ayahId: true },
      });

      const completedUniqueAyahCount = new Set(
        completedAyahs.map((item) => item.ayahId),
      ).size;

      const globalPercent = Math.min(
        100,
        Math.round(
          (completedUniqueAyahCount / targetAyahIds.length) * 10000,
        ) / 100,
      );

      const completed = globalPercent >= 100;

      if (completed) {
        await tx.hadef.updateMany({
          where: {
            id: hadefId,
            learnerId,
            status: "active",
          },
          data: { status: "completed" },
        });
      }

      return {
        hadefId,
        targetAyahCount: targetAyahIds.length,
        completedUniqueAyahCount,
        importedActivityAyahCount,
        newUniqueAyahCount,
        globalPercent,
        completed,
      };
    });
  }

  /**
   * Retourne les preuves réellement enregistrées pendant une période.
   * Le calcul du pourcentage journalier est réalisé par le service métier.
   */
  async findDailyEvidence(
    hadefId: string,
    learnerId: string,
    from: Date,
    to: Date,
  ) {
    if (!hadefId.trim()) throw new Error("Hadef id is required");
    if (!learnerId.trim()) throw new Error("Learner id is required");

    if (
      Number.isNaN(from.getTime()) ||
      Number.isNaN(to.getTime()) ||
      from >= to
    ) {
      throw new Error("Invalid Hadef daily evidence date range");
    }

    const hadef = await prisma.hadef.findFirst({
      where: { id: hadefId, learnerId },
      select: { id: true },
    });

    if (!hadef) throw new Error("Hadef not found");

    return prisma.hadefActivityAyah.findMany({
      where: {
        hadefId,
        recordedAt: {
          gte: from,
          lt: to,
        },
      },
      orderBy: [
        { recordedAt: "asc" },
        { id: "asc" },
      ],
      include: {
        ayah: {
          select: {
            id: true,
            number: true,
            surahNumber: true,
            pageNumber: true,
            juz: true,
            hizb: true,
            manzil: true,
            ruku: true,
          },
        },
        trace: {
          select: {
            activityId: true,
            status: true,
            activity: {
              select: {
                startedAt: true,
                endedAt: true,
                nachat: true,
                adaa: true,
                riwayaId: true,
                tariqId: true,
                wajhId: true,
                tikrar: true,
              },
            },
          },
        },
      },
    });
  }

  async getGlobalSummary(hadefId: string, learnerId: string) {
    const hadef = await prisma.hadef.findFirst({
      where: { id: hadefId, learnerId },
      select: {
        id: true,
        status: true,
        targets: {
          select: {
            ayahs: {
              select: { ayahId: true },
            },
          },
        },
      },
    });

    if (!hadef) throw new Error("Hadef not found");

    const targetAyahIds = [
      ...new Set(hadef.targets.flatMap((target) =>
        target.ayahs.map((ayah) => ayah.ayahId),
      )),
    ];

    if (targetAyahIds.length === 0) {
      throw new Error("Hadef target has no ayahs");
    }

    const progress = await prisma.hadefAyahProgress.findMany({
      where: {
        hadefId,
        ayahId: { in: targetAyahIds },
      },
      select: { ayahId: true },
    });

    const completedUniqueAyahCount = new Set(
      progress.map((item) => item.ayahId),
    ).size;

    return {
      hadefId,
      status: hadef.status,
      targetAyahCount: targetAyahIds.length,
      completedUniqueAyahCount,
      globalPercent: Math.min(
        100,
        Math.round(
          (completedUniqueAyahCount / targetAyahIds.length) * 10000,
        ) / 100,
      ),
      completed: completedUniqueAyahCount >= targetAyahIds.length,
    };
  }
}
