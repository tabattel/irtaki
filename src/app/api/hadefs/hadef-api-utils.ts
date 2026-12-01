import { NextResponse } from "next/server";

import { validateHadefTargetInput } from "@irtaki/persistence";

import type {
  CreateHadefInput,
  HadefAdaa,
  HadefDurationUnit,
  HadefFrequencyPeriod,
  HadefNachat,
  HadefQuantityUnit,
  HadefStatus,
  HadefTargetScope,
  HadefWeekday,
} from "@irtaki/persistence";

const NACHAT = [
  "qiraa", "listen", "tartil", "talkin", "memorize",
  "tathbit", "revise", "tadabbur", "khatma", "tahajjud",
] as const;

const ADAA = ["silence", "tarteel2", "tarteel1"] as const;

const TARGET_SCOPES = [
  "quran", "surah", "surah_range", "juz", "hizb",
  "nisf", "roboa", "page", "page_range", "ayah", "ayah_range",
] as const;

const DURATION_UNITS = ["day", "week", "month", "year"] as const;
const FREQUENCY_PERIODS = ["day", "week", "month", "year"] as const;

const WEEKDAYS = [
  "monday", "tuesday", "wednesday", "thursday",
  "friday", "saturday", "sunday",
] as const;

const QUANTITY_UNITS = [
  "ayah", "page", "surah", "juz", "hizb", "nisf", "roboa",
] as const;

const HADEF_STATUSES = [
  "draft",
  "active",
  "paused",
  "completed",
  "cancelled",
  "archived",
] as const;

export function parseHadefStatus(value: unknown): HadefStatus | null {
  if (typeof value !== "string") {
    return null;
  }

  return HADEF_STATUSES.find((status) => status === value) ?? null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isOptionalNullableString(value: unknown): boolean {
  return value === undefined || value === null || typeof value === "string";
}

function isOptionalPositiveInteger(value: unknown): boolean {
  return value === undefined || value === null ||
    (typeof value === "number" && Number.isInteger(value) && value > 0);
}

function parseDate(value: unknown): Date | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function parseCreateHadefInput(
  value: unknown,
): CreateHadefInput | null {
  if (!isRecord(value)) return null;

  if (
    typeof value.learnerId !== "string" ||
    value.learnerId.trim() === "" ||
    typeof value.title !== "string" ||
    value.title.trim().length === 0 ||
    value.title.trim().length > 180 ||
    typeof value.nachat !== "string" ||
    !NACHAT.includes(value.nachat as (typeof NACHAT)[number]) ||
    typeof value.allowRepeatedContent !== "boolean"
  ) {
    return null;
  }

  if (!isOptionalNullableString(value.description)) return null;

  if (
    typeof value.description === "string" &&
    value.description.length > 2000
  ) {
    return null;
  }

  if (
    value.adaa !== undefined &&
    value.adaa !== null &&
    (typeof value.adaa !== "string" ||
      !ADAA.includes(value.adaa as (typeof ADAA)[number]))
  ) {
    return null;
  }

  if (
    !isOptionalPositiveInteger(value.riwayaId) ||
    !isOptionalPositiveInteger(value.tariqId) ||
    !isOptionalPositiveInteger(value.wajhId) ||
    !isOptionalPositiveInteger(value.durationValue)
  ) {
    return null;
  }

  if (
    value.durationUnit !== undefined &&
    value.durationUnit !== null &&
    (typeof value.durationUnit !== "string" ||
      !DURATION_UNITS.includes(value.durationUnit as (typeof DURATION_UNITS)[number]))
  ) {
    return null;
  }

  const hasDurationValue =
    value.durationValue !== undefined && value.durationValue !== null;
  const hasDurationUnit =
    value.durationUnit !== undefined && value.durationUnit !== null;

  if (hasDurationValue !== hasDurationUnit) return null;

  const startDate = parseDate(value.startDate);
  if (!startDate) return null;

  let endDate: Date | null | undefined;

  if (value.endDate === null) {
    endDate = null;
  } else if (value.endDate === undefined) {
    endDate = undefined;
  } else {
    const parsed = parseDate(value.endDate);
    if (!parsed) return null;
    endDate = parsed;
  }

  if (endDate instanceof Date && endDate < startDate) {
    return null;
  }

  if (!isRecord(value.target)) return null;

  if (
    typeof value.target.scope !== "string" ||
    !TARGET_SCOPES.includes(value.target.scope as (typeof TARGET_SCOPES)[number]) ||
    !Array.isArray(value.target.ayahIds) ||
    !value.target.ayahIds.every(
      (id) => typeof id === "number" && Number.isInteger(id) && id > 0,
    ) ||
    !isOptionalNullableString(value.target.startValue) ||
    !isOptionalNullableString(value.target.endValue)
  ) {
    return null;
  }

  const uniqueTargetAyahCount = new Set(
    value.target.ayahIds as number[],
  ).size;

  if (uniqueTargetAyahCount === 0 || uniqueTargetAyahCount > 6236) {
    return null;
  }

  try {
    validateHadefTargetInput(value.target);
  } catch {
    return null;
  }

  let schedule: CreateHadefInput["schedule"];

  if (value.schedule !== undefined) {
    if (!isRecord(value.schedule)) return null;

    const raw = value.schedule;

    if (
      (raw.recurring !== undefined && typeof raw.recurring !== "boolean") ||
      (raw.repeatEvery !== undefined &&
        (typeof raw.repeatEvery !== "number" ||
          !Number.isInteger(raw.repeatEvery) ||
          raw.repeatEvery < 1)) ||
      (raw.repeatPeriod !== undefined &&
        raw.repeatPeriod !== null &&
        (typeof raw.repeatPeriod !== "string" ||
          !FREQUENCY_PERIODS.includes(
            raw.repeatPeriod as (typeof FREQUENCY_PERIODS)[number],
          ))) ||
      (raw.weekdays !== undefined &&
        (!Array.isArray(raw.weekdays) ||
          !raw.weekdays.every(
            (day) =>
              typeof day === "string" &&
              WEEKDAYS.includes(day as (typeof WEEKDAYS)[number]),
          ))) ||
      (raw.timeOfDay !== undefined &&
        raw.timeOfDay !== null &&
        (typeof raw.timeOfDay !== "string" ||
          !/^([01]\d|2[0-3]):[0-5]\d$/.test(raw.timeOfDay))) ||
      (raw.dailyTargetQuantity !== undefined &&
        raw.dailyTargetQuantity !== null &&
        (typeof raw.dailyTargetQuantity !== "number" ||
          !Number.isFinite(raw.dailyTargetQuantity) ||
          raw.dailyTargetQuantity <= 0)) ||
      (raw.dailyTargetUnit !== undefined &&
        raw.dailyTargetUnit !== null &&
        (typeof raw.dailyTargetUnit !== "string" ||
          !QUANTITY_UNITS.includes(
            raw.dailyTargetUnit as (typeof QUANTITY_UNITS)[number],
          ))) ||
      (raw.catchUpAllowed !== undefined &&
        typeof raw.catchUpAllowed !== "boolean")
    ) {
      return null;
    }

    const hasRepeatPeriod =
      raw.repeatPeriod !== undefined && raw.repeatPeriod !== null;

    if (raw.recurring === true && !hasRepeatPeriod) {
      return null;
    }

    const hasDailyQuantity =
      raw.dailyTargetQuantity !== undefined &&
      raw.dailyTargetQuantity !== null;

    const hasDailyUnit =
      raw.dailyTargetUnit !== undefined &&
      raw.dailyTargetUnit !== null;

    if (hasDailyQuantity !== hasDailyUnit) {
      return null;
    }

    schedule = {
      recurring: raw.recurring as boolean | undefined,
      repeatEvery: raw.repeatEvery as number | undefined,
      repeatPeriod: raw.repeatPeriod as HadefFrequencyPeriod | null | undefined,
      weekdays: raw.weekdays as HadefWeekday[] | undefined,
      timeOfDay: raw.timeOfDay as string | null | undefined,
      dailyTargetQuantity: raw.dailyTargetQuantity as number | null | undefined,
      dailyTargetUnit: raw.dailyTargetUnit as HadefQuantityUnit | null | undefined,
      catchUpAllowed: raw.catchUpAllowed as boolean | undefined,
    };
  }

  return {
    learnerId: value.learnerId,
    title: value.title,
    description: value.description as string | null | undefined,
    nachat: value.nachat as HadefNachat,
    adaa: value.adaa as HadefAdaa | null | undefined,
    riwayaId: value.riwayaId as number | null | undefined,
    tariqId: value.tariqId as number | null | undefined,
    wajhId: value.wajhId as number | null | undefined,
    allowRepeatedContent: value.allowRepeatedContent,
    startDate,
    endDate,
    durationValue: value.durationValue as number | null | undefined,
    durationUnit: value.durationUnit as HadefDurationUnit | null | undefined,
    target: {
      scope: value.target.scope as HadefTargetScope,
      startValue: value.target.startValue as string | null | undefined,
      endValue: value.target.endValue as string | null | undefined,
      ayahIds: value.target.ayahIds as number[],
    },
    schedule,
  };
}

export function hadefApiError(
  error: unknown,
  operation: string,
): NextResponse {
  const message = error instanceof Error ? error.message : "Unknown error";

  if (message === "Learner not found" || message === "Hadef not found") {
    return NextResponse.json({ error: message.toUpperCase().replaceAll(" ", "_") }, {
      status: 404,
    });
  }

  if (
    message === "Invalid Hadef status" ||
    message === "User id is required" ||
    message.startsWith("Hadef ") ||
    message.startsWith("Invalid ")
  ) {
    return NextResponse.json({ error: message.replaceAll(" ", "_").toUpperCase() }, {
      status: 400,
    });
  }

  console.error(`Hadef API ${operation} error:`, error);

  return NextResponse.json(
    { error: "INTERNAL_SERVER_ERROR" },
    { status: 500 },
  );
}
