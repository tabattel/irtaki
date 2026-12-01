import { prisma } from "../client/prisma";

export type CreateMushafActionEventInput = {
  learnerId: string;
  action: string;
  label: string;
  ayahIds: number[];
  occurredAt?: Date;
  details?: string | null;
  causeId?: string | null;
  causeLabel?: string | null;
  color?: string | null;
};

export class MushafActionEventRepository {
  async createForLearner(input: CreateMushafActionEventInput) {
    const learnerId = input.learnerId.trim();
    const action = input.action.trim();
    const label = input.label.trim();
    const ayahIds = [...new Set(input.ayahIds)];

    if (!learnerId || learnerId.length > 128) {
      throw new Error("Invalid learnerId");
    }

    if (!action || action.length > 100) {
      throw new Error("Invalid action");
    }

    if (!label || label.length > 500) {
      throw new Error("Invalid label");
    }

    if (
      !Array.isArray(input.ayahIds) ||
      ayahIds.length === 0 ||
      ayahIds.length > 100 ||
      ayahIds.some(
        (id) => !Number.isInteger(id) || id <= 0,
      )
    ) {
      throw new Error("Invalid ayahIds");
    }

    if (
      input.occurredAt !== undefined &&
      Number.isNaN(input.occurredAt.getTime())
    ) {
      throw new Error("Invalid occurredAt");
    }

    return prisma.$transaction(async (tx) => {
      const learner = await tx.learner.findUnique({
        where: { id: learnerId },
        select: { id: true },
      });

      if (!learner) {
        throw new Error("Learner not found");
      }

      const existingAyahs = await tx.ayah.findMany({
        where: { id: { in: ayahIds } },
        select: { id: true },
      });

      const existingIds = new Set(
        existingAyahs.map((ayah) => ayah.id),
      );

      const unknownIds = ayahIds.filter(
        (id) => !existingIds.has(id),
      );

      if (unknownIds.length > 0) {
        throw new Error("Unknown ayah IDs");
      }

      return tx.mushafActionEvent.create({
        data: {
          learnerId,
          action,
          label,
          ...(input.occurredAt
            ? { occurredAt: input.occurredAt }
            : {}),
          ...(input.details !== undefined
            ? { details: input.details }
            : {}),
          ...(input.causeId !== undefined
            ? { causeId: input.causeId }
            : {}),
          ...(input.causeLabel !== undefined
            ? { causeLabel: input.causeLabel }
            : {}),
          ...(input.color !== undefined
            ? { color: input.color }
            : {}),
          ayahs: {
            create: ayahIds.map((ayahId) => ({
              ayah: {
                connect: { id: ayahId },
              },
            })),
          },
        },
        include: {
          ayahs: {
            select: {
              ayahId: true,
            },
          },
        },
      });
    });
  }

  async findManyByLearnerId(
    learnerId: string,
    options?: {
      take?: number;
      action?: string;
    },
  ) {
    if (!learnerId.trim() || learnerId.length > 128) {
      throw new Error("Invalid learnerId");
    }

    const take = options?.take ?? 200;

    if (!Number.isInteger(take) || take < 1 || take > 1000) {
      throw new Error("Invalid take");
    }

    return prisma.mushafActionEvent.findMany({
      where: {
        learnerId,
        ...(options?.action
          ? { action: options.action }
          : {}),
      },
      include: {
        ayahs: {
          select: {
            ayahId: true,
          },
        },
      },
      orderBy: [
        { occurredAt: "desc" },
        { id: "desc" },
      ],
      take,
    });
  }
}
