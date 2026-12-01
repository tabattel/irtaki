import { prisma } from "../client/prisma";
import {
  buildHadefTargetAyahWhere,
  validateHadefTargetInput,
} from "./hadef-target-scope";

export type HadefNachat =
  | "qiraa"
  | "listen"
  | "tartil"
  | "talkin"
  | "memorize"
  | "tathbit"
  | "revise"
  | "tadabbur"
  | "khatma"
  | "tahajjud";

export type HadefAdaa =
  | "silence"
  | "tarteel2"
  | "tarteel1";

export type HadefTargetScope =
  | "quran"
  | "surah"
  | "surah_range"
  | "juz"
  | "hizb"
  | "nisf"
  | "roboa"
  | "page"
  | "page_range"
  | "ayah"
  | "ayah_range";

export type HadefDurationUnit =
  | "day"
  | "week"
  | "month"
  | "year";

export type HadefFrequencyPeriod =
  | "day"
  | "week"
  | "month"
  | "year";

export type HadefWeekday =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";

export type HadefQuantityUnit =
  | "ayah"
  | "page"
  | "surah"
  | "juz"
  | "hizb"
  | "nisf"
  | "roboa";

export type HadefStatus =
  | "draft"
  | "active"
  | "paused"
  | "completed"
  | "cancelled"
  | "archived";

export type CreateHadefInput = {
  learnerId: string;
  title: string;
  description?: string | null;

  nachat: HadefNachat;
  adaa?: HadefAdaa | null;

  riwayaId?: number | null;
  tariqId?: number | null;
  wajhId?: number | null;

  allowRepeatedContent: boolean;

  startDate: Date;
  endDate?: Date | null;
  durationValue?: number | null;
  durationUnit?: HadefDurationUnit | null;

  target: {
    scope: HadefTargetScope;
    startValue?: string | null;
    endValue?: string | null;
    ayahIds: number[];
  };

  schedule?: {
    recurring?: boolean;
    repeatEvery?: number;
    repeatPeriod?: HadefFrequencyPeriod | null;
    weekdays?: HadefWeekday[];
    timeOfDay?: string | null;
    dailyTargetQuantity?: number | null;
    dailyTargetUnit?: HadefQuantityUnit | null;
    catchUpAllowed?: boolean;
  };
};

const VALID_NACHAT: readonly HadefNachat[] = [
  "qiraa",
  "listen",
  "tartil",
  "talkin",
  "memorize",
  "tathbit",
  "revise",
  "tadabbur",
  "khatma",
  "tahajjud",
];

const VALID_ADAA: readonly HadefAdaa[] = [
  "silence",
  "tarteel2",
  "tarteel1",
];

function assertValidDate(value: Date, field: string): void {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
    throw new Error(`Invalid ${field}`);
  }
}

function validateCreateInput(input: CreateHadefInput): number[] {
  if (!input.learnerId.trim()) {
    throw new Error("Hadef learnerId is required");
  }

  if (
    !input.title.trim() ||
    input.title.trim().length > 180
  ) {
    throw new Error("Hadef title must contain 1 to 180 characters");
  }

  if (
    input.description !== undefined &&
    input.description !== null &&
    input.description.length > 2000
  ) {
    throw new Error("Hadef description is too long");
  }

  if (!VALID_NACHAT.includes(input.nachat)) {
    throw new Error("Invalid Hadef nachat");
  }

  if (
    input.adaa !== undefined &&
    input.adaa !== null &&
    !VALID_ADAA.includes(input.adaa)
  ) {
    throw new Error("Invalid Hadef adaa");
  }

  if (typeof input.allowRepeatedContent !== "boolean") {
    throw new Error("Hadef repetition choice is required");
  }

  assertValidDate(input.startDate, "startDate");

  if (input.endDate !== undefined && input.endDate !== null) {
    assertValidDate(input.endDate, "endDate");

    if (input.endDate < input.startDate) {
      throw new Error("Hadef endDate must not precede startDate");
    }
  }

  const hasDurationValue =
    input.durationValue !== undefined && input.durationValue !== null;
  const hasDurationUnit =
    input.durationUnit !== undefined && input.durationUnit !== null;

  if (hasDurationValue !== hasDurationUnit) {
    throw new Error("Hadef duration value and unit must be provided together");
  }

  if (
    hasDurationValue &&
    (!Number.isInteger(input.durationValue) || input.durationValue! < 1)
  ) {
    throw new Error("Hadef duration must be a positive integer");
  }

  if (!input.target || !Array.isArray(input.target.ayahIds)) {
    throw new Error("Hadef target is required");
  }

  validateHadefTargetInput(input.target);

  const ayahIds = [...new Set(input.target.ayahIds)];

  if (
    ayahIds.length === 0 ||
    ayahIds.length > 6236 ||
    ayahIds.some((id) => !Number.isInteger(id) || id <= 0)
  ) {
    throw new Error("Hadef target must contain valid ayah IDs");
  }

  const schedule = input.schedule;

  if (schedule?.recurring === true && !schedule.repeatPeriod) {
    throw new Error("Hadef repeatPeriod is required for recurring goals");
  }

  if (
    schedule?.repeatEvery !== undefined &&
    (!Number.isInteger(schedule.repeatEvery) || schedule.repeatEvery < 1)
  ) {
    throw new Error("Hadef repeatEvery must be a positive integer");
  }

  if (
    schedule?.timeOfDay !== undefined &&
    schedule.timeOfDay !== null &&
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(schedule.timeOfDay)
  ) {
    throw new Error("Hadef timeOfDay must use HH:mm format");
  }

  const hasDailyQuantity =
    schedule?.dailyTargetQuantity !== undefined &&
    schedule.dailyTargetQuantity !== null;
  const hasDailyUnit =
    schedule?.dailyTargetUnit !== undefined &&
    schedule.dailyTargetUnit !== null;

  if (hasDailyQuantity !== hasDailyUnit) {
    throw new Error("Daily target quantity and unit must be provided together");
  }

  if (
    hasDailyQuantity &&
    (
      !Number.isFinite(schedule!.dailyTargetQuantity) ||
      schedule!.dailyTargetQuantity! <= 0
    )
  ) {
    throw new Error("Hadef daily target must be positive");
  }

  return ayahIds;
}

export class HadefRepository {
  async create(input: CreateHadefInput) {
    const ayahIds = validateCreateInput(input);

    return prisma.$transaction(async (tx) => {
      const learner = await tx.learner.findUnique({
        where: { id: input.learnerId },
        select: { id: true },
      });

      if (!learner) {
        throw new Error("Learner not found");
      }

      if (
        input.riwayaId !== undefined &&
        input.riwayaId !== null
      ) {
        const riwaya = await tx.riwaya.findUnique({
          where: { id: input.riwayaId },
          select: { id: true },
        });

        if (!riwaya) throw new Error("Hadef riwaya not found");
      }

      if (
        input.tariqId !== undefined &&
        input.tariqId !== null
      ) {
        if (input.riwayaId == null) {
          throw new Error("Hadef tariq requires a riwaya");
        }

        const tariq = await tx.tariq.findUnique({
          where: { id: input.tariqId },
          select: { id: true, riwayaId: true },
        });

        if (!tariq) throw new Error("Hadef tariq not found");

        if (tariq.riwayaId !== input.riwayaId) {
          throw new Error("Hadef tariq does not belong to selected riwaya");
        }
      }

      if (
        input.wajhId !== undefined &&
        input.wajhId !== null
      ) {
        if (input.tariqId == null) {
          throw new Error("Hadef wajh requires a tariq");
        }

        const wajh = await tx.wajh.findUnique({
          where: { id: input.wajhId },
          select: { id: true, tariqId: true },
        });

        if (!wajh) throw new Error("Hadef wajh not found");

        if (wajh.tariqId !== input.tariqId) {
          throw new Error("Hadef wajh does not belong to selected tariq");
        }
      }

      const existingAyahs = await tx.ayah.findMany({
        where: { id: { in: ayahIds } },
        select: { id: true },
      });

      if (existingAyahs.length !== ayahIds.length) {
        throw new Error("Hadef target contains unknown ayah IDs");
      }

      const expectedTargetAyahs = await tx.ayah.findMany({
        where: buildHadefTargetAyahWhere(input.target),
        select: { id: true },
        orderBy: { id: "asc" },
      });

      const expectedAyahIds = expectedTargetAyahs.map((ayah) => ayah.id);
      const providedAyahIds = [...ayahIds].sort((a, b) => a - b);

      if (
        expectedAyahIds.length !== providedAyahIds.length ||
        expectedAyahIds.some(
          (ayahId, index) => ayahId !== providedAyahIds[index],
        )
      ) {
        throw new Error(
          "Hadef target ayahIds do not match declared scope and bounds",
        );
      }

      const schedule = input.schedule;

      return tx.hadef.create({
        data: {
          learnerId: input.learnerId,
          title: input.title.trim(),
          description: input.description?.trim() || null,

          nachat: input.nachat,
          adaa: input.adaa ?? null,

          riwayaId: input.riwayaId ?? null,
          tariqId: input.tariqId ?? null,
          wajhId: input.wajhId ?? null,

          allowRepeatedContent: input.allowRepeatedContent,

          startDate: input.startDate,
          endDate: input.endDate ?? null,
          durationValue: input.durationValue ?? null,
          durationUnit: input.durationUnit ?? null,

          targets: {
            create: {
              scope: input.target.scope,
              startValue: input.target.startValue ?? null,
              endValue: input.target.endValue ?? null,
              ayahs: {
                create: ayahIds.map((ayahId) => ({
                  ayah: { connect: { id: ayahId } },
                })),
              },
            },
          },

          schedule: {
            create: {
              recurring: schedule?.recurring ?? false,
              repeatEvery: schedule?.repeatEvery ?? 1,
              repeatPeriod:
                schedule?.recurring === true
                  ? schedule.repeatPeriod!
                  : null,
              weekdays: schedule?.weekdays ?? [],
              timeOfDay: schedule?.timeOfDay ?? null,
              dailyTargetQuantity: schedule?.dailyTargetQuantity ?? null,
              dailyTargetUnit: schedule?.dailyTargetUnit ?? null,
              catchUpAllowed: schedule?.catchUpAllowed ?? true,
            },
          },
        },
        include: {
          targets: {
            include: {
              ayahs: {
                select: { ayahId: true },
              },
            },
          },
          schedule: true,
        },
      });
    });
  }

  async findById(id: string, learnerId: string) {
    return prisma.hadef.findFirst({
      where: { id, learnerId },
      include: {
        targets: {
          include: {
            ayahs: {
              select: { ayahId: true },
              orderBy: { ayahId: "asc" },
            },
          },
        },
        schedule: true,
        reminders: true,
      },
    });
  }

  async findManyByLearnerId(learnerId: string) {
    return prisma.hadef.findMany({
      where: { learnerId },
      orderBy: [
        { createdAt: "desc" },
        { id: "desc" },
      ],
      include: {
        targets: {
          select: {
            id: true,
            scope: true,
            startValue: true,
            endValue: true,
            _count: {
              select: { ayahs: true },
            },
          },
        },
        schedule: true,
        reminders: true,
        _count: {
          select: {
            ayahProgress: true,
            occurrences: true,
          },
        },
      },
    });
  }

  async updateStatus(
    id: string,
    learnerId: string,
    status: HadefStatus,
  ) {
    const result = await prisma.hadef.updateMany({
      where: { id, learnerId },
      data: { status },
    });

    if (result.count === 0) {
      throw new Error("Hadef not found");
    }

    return this.findById(id, learnerId);
  }

  async delete(id: string, learnerId: string): Promise<boolean> {
    const result = await prisma.hadef.deleteMany({
      where: { id, learnerId },
    });

    return result.count === 1;
  }

  async createReminder(
    hadefId: string,
    learnerId: string,
    input: {
      timeOfDay: string;
      enabled?: boolean;
      weekdays?: HadefWeekday[];
      channel?: "in_app" | "push";
      message?: string | null;
    },
  ) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.timeOfDay)) {
      throw new Error("Hadef reminder time must use HH:mm format");
    }

    const hadef = await prisma.hadef.findFirst({
      where: { id: hadefId, learnerId },
      select: { id: true },
    });

    if (!hadef) throw new Error("Hadef not found");

    return prisma.hadefReminder.create({
      data: {
        hadefId,
        timeOfDay: input.timeOfDay,
        enabled: input.enabled ?? true,
        weekdays: input.weekdays ?? [],
        channel: input.channel ?? "in_app",
        message: input.message?.trim() || null,
      },
    });
  }
}
