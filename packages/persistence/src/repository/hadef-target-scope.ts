import type { HadefTargetScope } from "./hadef-repository";

type TargetRecord = Record<string, unknown>;

type ParsedTarget = {
  scope: HadefTargetScope;
  startValue?: number;
  endValue?: number;
};

export type HadefTargetAyahWhere = {
  id?: number | { gte?: number; lte?: number };
  surahNumber?: number | { gte?: number; lte?: number };
  pageNumber?: number | { gte?: number; lte?: number };
  juz?: number;
  hizb?: number | { gte?: number; lte?: number };
};

const VALID_SCOPES: readonly HadefTargetScope[] = [
  "quran",
  "surah",
  "surah_range",
  "juz",
  "hizb",
  "nisf",
  "roboa",
  "page",
  "page_range",
  "ayah",
  "ayah_range",
];

function isRecord(value: unknown): value is TargetRecord {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function hasValue(value: unknown): boolean {
  return value !== undefined && value !== null;
}

function parsePositiveInteger(
  value: unknown,
  field: string,
  maximum: number,
): number {
  if (typeof value !== "string" || !/^\d+$/.test(value.trim())) {
    throw new Error(`Hadef target ${field} must be a positive integer`);
  }

  const parsed = Number(value.trim());

  if (
    !Number.isSafeInteger(parsed) ||
    parsed < 1 ||
    parsed > maximum
  ) {
    throw new Error(`Hadef target ${field} is outside its valid range`);
  }

  return parsed;
}

function parseTarget(value: unknown): ParsedTarget {
  if (!isRecord(value)) {
    throw new Error("Hadef target is required");
  }

  if (
    typeof value.scope !== "string" ||
    !VALID_SCOPES.includes(value.scope as HadefTargetScope)
  ) {
    throw new Error("Hadef target scope is invalid");
  }

  const scope = value.scope as HadefTargetScope;
  const hasStart = hasValue(value.startValue);
  const hasEnd = hasValue(value.endValue);

  if (scope === "quran") {
    if (hasStart || hasEnd) {
      throw new Error("Hadef Quran target must not contain bounds");
    }

    return { scope };
  }

  const singleLimits: Partial<Record<HadefTargetScope, number>> = {
    surah: 114,
    juz: 30,
    hizb: 60,
    nisf: 120,
    roboa: 240,
    page: 604,
    ayah: 6236,
  };

  const rangeLimits: Partial<Record<HadefTargetScope, number>> = {
    surah_range: 114,
    page_range: 604,
    ayah_range: 6236,
  };

  const rangeMaximum = rangeLimits[scope];

  if (rangeMaximum !== undefined) {
    if (!hasStart || !hasEnd) {
      throw new Error("Hadef target range requires startValue and endValue");
    }

    const startValue = parsePositiveInteger(
      value.startValue,
      "startValue",
      rangeMaximum,
    );

    const endValue = parsePositiveInteger(
      value.endValue,
      "endValue",
      rangeMaximum,
    );

    if (startValue > endValue) {
      throw new Error("Hadef target startValue must not exceed endValue");
    }

    return { scope, startValue, endValue };
  }

  const singleMaximum = singleLimits[scope];

  if (singleMaximum === undefined) {
    throw new Error("Hadef target scope is invalid");
  }

  if (!hasStart) {
    throw new Error("Hadef target startValue is required");
  }

  if (hasEnd) {
    throw new Error("Hadef single target must not contain endValue");
  }

  const startValue = parsePositiveInteger(
    value.startValue,
    "startValue",
    singleMaximum,
  );

  return { scope, startValue };
}

export function validateHadefTargetInput(value: unknown): void {
  parseTarget(value);
}

export function buildHadefTargetAyahWhere(
  value: unknown,
): HadefTargetAyahWhere {
  const target = parseTarget(value);
  const start = target.startValue;
  const end = target.endValue;

  switch (target.scope) {
    case "quran":
      return {};

    case "surah":
      return { surahNumber: start! };

    case "surah_range":
      return {
        surahNumber: { gte: start!, lte: end! },
      };

    case "juz":
      return { juz: start! };

    case "hizb":
      // Ayah.hizb contient le numéro du Rub' (1..240).
      return {
        hizb: {
          gte: (start! - 1) * 4 + 1,
          lte: start! * 4,
        },
      };

    case "nisf":
      // Un Nisf représente deux Rub' consécutifs.
      return {
        hizb: {
          gte: (start! - 1) * 2 + 1,
          lte: start! * 2,
        },
      };

    case "roboa":
      // Un Roboa correspond à un Rub' (1..240).
      return { hizb: start! };

    case "page":
      return { pageNumber: start! };

    case "page_range":
      return {
        pageNumber: { gte: start!, lte: end! },
      };

    case "ayah":
      return { id: start! };

    case "ayah_range":
      return {
        id: { gte: start!, lte: end! },
      };
  }
}
