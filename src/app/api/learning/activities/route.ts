import { NextResponse } from "next/server";
import { prisma } from "@irtaki/persistence";

import { getAuthenticatedUserFromRequest } from "@/auth/http/get-authenticated-user";
import { createLearningEngine } from "@/application/learning/learning-engine";
import { selectCompatibleProgressGoals } from "@/application/learning/goal-progress-selection";
import { calculatePageFraction } from "@/application/learning/page-line-progress";

const TASK_ACTIONS = [
  "listen",
  "recite",
  "memorize",
  "revise",
  "tadabbur",
  "talkin",
  "tathbit",
  "read",
  "qiraa",
  "khatma",
  "tahajjud",
  "tarteel1",
  "tarteel2",
] as const;

const FINAL_STATUSES = ["completed", "partial", "failed", "skipped"] as const;

type TaskAction = (typeof TASK_ACTIONS)[number];
type FinalStatus = (typeof FINAL_STATUSES)[number];

type MushafTrackingMode =
  | "reading"
  | "qiraa"
  | "listening"
  | "recitation"
  | "talqin"
  | "memorization"
  | "tathbit"
  | "review"
  | "tadabbur"
  | "khatma"
  | "tahajjud";

const MUSHAF_TRACKING_ACTIONS: Record<MushafTrackingMode, TaskAction> = {
  reading: "read",
  qiraa: "qiraa",
  listening: "listen",
  recitation: "recite",
  talqin: "talkin",
  memorization: "memorize",
  tathbit: "tathbit",
  review: "revise",
  tadabbur: "tadabbur",
  khatma: "khatma",
  tahajjud: "tahajjud",
};

const MUSHAF_TRACKING_ADAA = [
  "tarteel1",
  "tarteel2",
  "silence",
] as const;

function isPositiveInteger(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value > 0
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

type ParsedPageLineMetadata = {
  lineNumbersByAyah: Record<string, number[]>;
  pageLineCount: number;
  pageNumber: number;
  fraction: number;
};

function parsePageLineMetadata(
  body: Record<string, unknown>,
  ayahIds: number[],
): { metadata: ParsedPageLineMetadata | null; invalid: boolean } {
  const metadataKeys = [
    "lineNumbersByAyah",
    "pageLineCount",
    "pageNumber",
  ] as const;

  const hasMetadata = metadataKeys.some((key) =>
    Object.prototype.hasOwnProperty.call(body, key),
  );

  // Compatibilité avec les anciens clients qui n'envoient aucun champ.
  if (!hasMetadata) {
    return { metadata: null, invalid: false };
  }

  const rawLineMap = body.lineNumbersByAyah;
  const pageLineCount = body.pageLineCount;
  const pageNumber = body.pageNumber;

  if (
    !isRecord(rawLineMap) ||
    typeof pageLineCount !== "number" ||
    !Number.isInteger(pageLineCount) ||
    pageLineCount < 1 ||
    pageLineCount > 100 ||
    typeof pageNumber !== "number" ||
    !Number.isInteger(pageNumber) ||
    pageNumber < 1 ||
    pageNumber > 604
  ) {
    return { metadata: null, invalid: true };
  }

  const expectedKeys = ayahIds.map(String).sort();
  const actualKeys = Object.keys(rawLineMap).sort();

  if (
    ayahIds.length === 0 ||
    actualKeys.length !== expectedKeys.length ||
    !actualKeys.every((key, index) => key === expectedKeys[index])
  ) {
    return { metadata: null, invalid: true };
  }

  const lineNumbersByAyah: Record<string, number[]> = {};

  for (const ayahId of ayahIds) {
    const value = rawLineMap[String(ayahId)];

    if (
      !Array.isArray(value) ||
      value.length === 0 ||
      !value.every(
        (line) =>
          typeof line === "number" &&
          Number.isInteger(line) &&
          line >= 1 &&
          line <= pageLineCount,
      )
    ) {
      return { metadata: null, invalid: true };
    }

    lineNumbersByAyah[String(ayahId)] = [...new Set(value as number[])];
  }

  const fraction = calculatePageFraction(
    lineNumbersByAyah,
    pageLineCount,
  );

  if (fraction === null) {
    return { metadata: null, invalid: true };
  }

  return {
    metadata: {
      lineNumbersByAyah,
      pageLineCount,
      pageNumber,
      fraction,
    },
    invalid: false,
  };
}

function respondToError(error: unknown) {
  const message = error instanceof Error ? error.message : "UNKNOWN_ERROR";

  if (message === "Learner not found" || message === "Activity not found") {
    return NextResponse.json(
      { error: message.toUpperCase().replaceAll(" ", "_") },
      { status: 404 },
    );
  }
  if (message === "Activity is already finished") {
    return NextResponse.json(
      { error: "ACTIVITY_ALREADY_FINISHED" },
      { status: 409 },
    );
  }
  if (
    message.includes("required") ||
    message.includes("invalid") ||
    message.includes("must be after") ||
    message.includes("adaa") ||
    message.startsWith("Ayah not found")
  ) {
    return NextResponse.json({ error: message }, { status: 400 });
  }

  console.error("Learning activity API error:", error);

  // Diagnostic temporaire du 500 en développement.
  const diagnostic =
    process.env.NODE_ENV === "development"
      ? {
          debug: {
            name: error instanceof Error ? error.name : "UnknownError",
            message,
          },
        }
      : {};

  return NextResponse.json(
    { error: "INTERNAL_SERVER_ERROR", ...diagnostic },
    { status: 500 },
  );
}


export async function GET(request: Request) {
  try {
    const user = await getAuthenticatedUserFromRequest(request);

    if (!user) {
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }

    const url = new URL(request.url);
    const learnerId = url.searchParams.get("learnerId");
    const modeValue = url.searchParams.get("mode");
    const riwayaId = Number(url.searchParams.get("riwayaId"));

    if (
      !learnerId ||
      !modeValue ||
      !Object.prototype.hasOwnProperty.call(
        MUSHAF_TRACKING_ACTIONS,
        modeValue,
      ) ||
      !Number.isInteger(riwayaId) ||
      riwayaId <= 0
    ) {
      return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
    }

    const engine = createLearningEngine();
    const learners = await engine.getHistoryLearners(user.id);

    if (!learners.some((learner) => learner.id === learnerId)) {
      return NextResponse.json(
        { error: "LEARNER_NOT_FOUND" },
        { status: 404 },
      );
    }

    const records = await prisma.activity.findMany({
      where: {
        learnerId,
        mushafMode: modeValue,
        riwayaId,
      },
      orderBy: { startedAt: "desc" },
      take: 200,
      select: {
        id: true,
        startedAt: true,
        durationSec: true,
        rangeStartSurah: true,
        rangeStartAyah: true,
        rangeEndSurah: true,
        rangeEndAyah: true,
        riwayaId: true,
        tariqId: true,
        wajhId: true,
        action: true,
        nachat: true,
        adaa: true,
        tikrar: true,
      },
    });

    const turuq = await prisma.tariq.findMany({
      where: { riwayaId },
      select: { id: true, name: true },
      orderBy: { id: "asc" },
    });

    return NextResponse.json({
      records: records.map((record) => ({
        ...record,
        startedAt: record.startedAt.toISOString(),
      })),
      turuq,
    });
  } catch (error) {
    return respondToError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }

    const parsed: unknown = await request.json().catch(() => null);
    if (!isRecord(parsed)) {
      return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
    }

    const body = parsed;
    const engine = createLearningEngine();


    if (body.intent === "track-mushaf-range") {
      const modeValue = body.mode;

      if (
        typeof body.learnerId !== "string" ||
        body.learnerId.length === 0 ||
        body.learnerId.length > 128 ||
        typeof modeValue !== "string" ||
        !Object.prototype.hasOwnProperty.call(
          MUSHAF_TRACKING_ACTIONS,
          modeValue,
        )
      ) {
        return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
      }

      const mode = modeValue as MushafTrackingMode;
      const startSurah = body.startSurah;
      const startAyah = body.startAyah;
      const endSurah = body.endSurah;
      const endAyah = body.endAyah;
      const riwayaId = body.riwayaId;
      const tikrar = body.tikrar;
      // Nachat est déduit du mode Mushaf.
      // Seules les anciennes valeurs Adaa sont acceptées en compatibilité.
      const legacyAdaa = body.nachat;
      const requestedAdaa =
        body.adaa ??
        (legacyAdaa === "tarteel1" ||
        legacyAdaa === "tarteel2" ||
        legacyAdaa === "silent"
          ? legacyAdaa
          : undefined);
      // Le mode listening ne possède pas de modalité Adaa.
      const adaa =
        mode === "listening"
          ? undefined
          : requestedAdaa === "silent"
            ? "silence"
            : requestedAdaa;
      const requestedDurationMs = body.durationMs;
      const requestedStartedAt = body.startedAt;

      if (
        !isPositiveInteger(startSurah) ||
        startSurah > 114 ||
        !isPositiveInteger(endSurah) ||
        endSurah > 114 ||
        !isPositiveInteger(startAyah) ||
        !isPositiveInteger(endAyah) ||
        !isPositiveInteger(riwayaId) ||
        typeof tikrar !== "number" ||
        !Number.isInteger(tikrar) ||
        tikrar < (mode === "listening" ? 0 : 1) ||
        tikrar > 99 ||
        (mode !== "listening" &&
          (typeof adaa !== "string" ||
            !MUSHAF_TRACKING_ADAA.includes(
              adaa as (typeof MUSHAF_TRACKING_ADAA)[number],
            )))
      ) {
        return NextResponse.json(
          { error: "INVALID_TRACKING_DATA" },
          { status: 400 },
        );
      }

      let startedAt = new Date();
      let trackedDurationSec: number | undefined;

      const hasTimedSessionData =
        (mode === "listening" || adaa === "silence") &&
        (requestedDurationMs !== undefined ||
          requestedStartedAt !== undefined);

      if (hasTimedSessionData) {
        if (
          typeof requestedDurationMs !== "number" ||
          !Number.isSafeInteger(requestedDurationMs) ||
          requestedDurationMs < 0 ||
          typeof requestedStartedAt !== "string" ||
          !Number.isFinite(Date.parse(requestedStartedAt))
        ) {
          return NextResponse.json(
            {
              error:
                mode === "listening"
                  ? "INVALID_LISTENING_DURATION"
                  : "INVALID_SILENT_DURATION",
            },
            { status: 400 },
          );
        }

        startedAt = new Date(requestedStartedAt);
        trackedDurationSec = Math.floor(requestedDurationMs / 1000);
      }

      if (
        startSurah > endSurah ||
        (startSurah === endSurah && startAyah > endAyah)
      ) {
        return NextResponse.json(
          { error: "INVALID_AYAH_RANGE" },
          { status: 400 },
        );
      }

      let tariqId: number | undefined;

      if (body.tariqId !== undefined && body.tariqId !== null) {
        if (!isPositiveInteger(body.tariqId)) {
          return NextResponse.json(
            { error: "INVALID_TARIQ_ID" },
            { status: 400 },
          );
        }

        tariqId = body.tariqId;

        const matchingTariq = await prisma.tariq.findFirst({
          where: { id: tariqId, riwayaId },
          select: { id: true },
        });

        if (!matchingTariq) {
          return NextResponse.json(
            { error: "TARIQ_RIWAYA_MISMATCH" },
            { status: 400 },
          );
        }
      }

      let wajhId: number | undefined;

      if (body.wajhId !== undefined && body.wajhId !== null) {
        if (!isPositiveInteger(body.wajhId)) {
          return NextResponse.json(
            { error: "INVALID_WAJH_ID" },
            { status: 400 },
          );
        }

        if (tariqId === undefined) {
          return NextResponse.json(
            { error: "TARIQ_REQUIRED_FOR_WAJH" },
            { status: 400 },
          );
        }

        wajhId = body.wajhId;

        const matchingWajh = await prisma.wajh.findFirst({
          where: {
            id: wajhId,
            tariqId,
          },
          select: { id: true },
        });

        if (!matchingWajh) {
          return NextResponse.json(
            { error: "WAJH_TARIQ_MISMATCH" },
            { status: 400 },
          );
        }
      }

      // Résout la plage en ayahs réelles avant de créer l'activité.
      const rangeAyahs = await prisma.ayah.findMany({
        where:
          startSurah === endSurah
            ? {
                surahNumber: startSurah,
                number: {
                  gte: startAyah,
                  lte: endAyah,
                },
              }
            : {
                OR: [
                  {
                    surahNumber: startSurah,
                    number: { gte: startAyah },
                  },
                  {
                    surahNumber: {
                      gt: startSurah,
                      lt: endSurah,
                    },
                  },
                  {
                    surahNumber: endSurah,
                    number: { lte: endAyah },
                  },
                ],
              },
        select: {
          id: true,
          surahNumber: true,
          number: true,
        },
        orderBy: [
          { surahNumber: "asc" },
          { number: "asc" },
        ],
      });

      const firstRangeAyah = rangeAyahs[0];
      const lastRangeAyah = rangeAyahs[rangeAyahs.length - 1];

      if (
        !firstRangeAyah ||
        !lastRangeAyah ||
        firstRangeAyah.surahNumber !== startSurah ||
        firstRangeAyah.number !== startAyah ||
        lastRangeAyah.surahNumber !== endSurah ||
        lastRangeAyah.number !== endAyah
      ) {
        return NextResponse.json(
          { error: "INVALID_AYAH_RANGE" },
          { status: 400 },
        );
      }

      const created = await engine.startActivity(user.id, {
        learnerId: body.learnerId,
        action: MUSHAF_TRACKING_ACTIONS[mode],
        nachat: MUSHAF_TRACKING_ACTIONS[mode],
        ...(adaa !== undefined
          ? { adaa: adaa as (typeof MUSHAF_TRACKING_ADAA)[number] }
          : {}),
        startedAt,
        riwayaId,
        ...(tariqId !== undefined ? { tariqId } : {}),
        ...(wajhId !== undefined ? { wajhId } : {}),
      });

      const activityId = (created as { id?: unknown } | null)?.id;

      if (typeof activityId !== "string" || activityId.length === 0) {
        throw new Error("Mushaf tracking activity creation failed");
      }

      await prisma.activity.update({
        where: { id: activityId },
        data: {
          mushafMode: mode,
          rangeStartSurah: startSurah,
          rangeStartAyah: startAyah,
          rangeEndSurah: endSurah,
          rangeEndAyah: endAyah,
          nachat: MUSHAF_TRACKING_ACTIONS[mode],
          ...(adaa !== undefined
            ? { adaa: adaa as (typeof MUSHAF_TRACKING_ADAA)[number] }
            : {}),
          tikrar,
          ...(wajhId !== undefined ? { wajhId } : {}),
        },
      });

      // Enregistre les ayahs de la plage dans l'activité existante.
      await engine.recordActivityAyahTraces(user.id, {
        learnerId: body.learnerId,
        activityId,
        ayahIds: rangeAyahs.map((ayah) => ayah.id),
      });

      await engine.finishActivity(user.id, {
        learnerId: body.learnerId,
        activityId,
        status: "completed",
      });

      // finishActivity calcule la fin de l'activite.
      // Pour le mode chronometre, on remplace sa duree murale
      // par la duree active reelle, sans compter les pauses.
      if (trackedDurationSec !== undefined) {
        await prisma.activity.update({
          where: { id: activityId },
          data: { durationSec: trackedDurationSec },
        });
      }

      return NextResponse.json(
        {
          activityId,
          learnerId: body.learnerId,
          mode,
          startedAt: startedAt.toISOString(),
          status: "completed",
        },
        { status: 201 },
      );
    }

    if (body.intent === "tag-mushaf-tracking") {
      const modeValue = body.mode;
      const learnerId = body.learnerId;
      const activityId = body.activityId;

      if (
        typeof learnerId !== "string" ||
        learnerId.length === 0 ||
        learnerId.length > 128 ||
        typeof activityId !== "string" ||
        activityId.length === 0 ||
        activityId.length > 128 ||
        typeof modeValue !== "string" ||
        !Object.prototype.hasOwnProperty.call(
          MUSHAF_TRACKING_ACTIONS,
          modeValue,
        )
      ) {
        return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
      }

      const mode = modeValue as MushafTrackingMode;
      const startSurah = body.startSurah;
      const startAyah = body.startAyah;
      const endSurah = body.endSurah;
      const endAyah = body.endAyah;
      const riwayaId = body.riwayaId;
      const tikrar = body.tikrar;
      const requestedDurationMs = body.durationMs;

      let durationSec: number | undefined;

      if (requestedDurationMs !== undefined) {
        if (
          !isPositiveInteger(requestedDurationMs) ||
          requestedDurationMs > 3_600_000
        ) {
          return NextResponse.json(
            { error: "INVALID_TARTEEL_DURATION" },
            { status: 400 },
          );
        }

        durationSec = Math.floor(requestedDurationMs / 1000);
      }

      if (
        !isPositiveInteger(startSurah) ||
        startSurah > 114 ||
        !isPositiveInteger(endSurah) ||
        endSurah > 114 ||
        !isPositiveInteger(startAyah) ||
        !isPositiveInteger(endAyah) ||
        !isPositiveInteger(riwayaId) ||
        typeof tikrar !== "number" ||
        !Number.isInteger(tikrar) ||
        tikrar < 1 ||
        tikrar > 99
      ) {
        return NextResponse.json(
          { error: "INVALID_TRACKING_DATA" },
          { status: 400 },
        );
      }

      if (
        startSurah > endSurah ||
        (startSurah === endSurah && startAyah > endAyah)
      ) {
        return NextResponse.json(
          { error: "INVALID_AYAH_RANGE" },
          { status: 400 },
        );
      }

      const ownedLearners = await engine.getHistoryLearners(user.id);

      if (!ownedLearners.some((learner) => learner.id === learnerId)) {
        return NextResponse.json(
          { error: "LEARNER_NOT_FOUND" },
          { status: 404 },
        );
      }

      // Vérifie l'Adaa avant toute attribution du suivi Mushaf/Tartil.
      // Une activité silence reste dans son Nachat, sans classement Tartil.
      const existingActivity = await prisma.activity.findFirst({
        where: {
          id: activityId,
          learnerId,
          riwayaId,
          action: MUSHAF_TRACKING_ACTIONS[mode],
        },
        select: {
          adaa: true,
        },
      });

      if (!existingActivity) {
        return NextResponse.json(
          { error: "ACTIVITY_NOT_FOUND" },
          { status: 404 },
        );
      }

      if (existingActivity.adaa === "silence") {
        return NextResponse.json({
          activityId,
          mode,
          tagged: false,
          skipped: true,
          reason: "SILENCE_ADAA",
        });
      }

      // Étiquette l'activité déjà créée : aucune nouvelle activité, aucun doublon.
      const tagged = await prisma.activity.updateMany({
        where: {
          id: activityId,
          learnerId,
          riwayaId,
          action: MUSHAF_TRACKING_ACTIONS[mode],
          mushafMode: null,
        },
        data: {
          mushafMode: mode,
          rangeStartSurah: startSurah,
          rangeStartAyah: startAyah,
          rangeEndSurah: endSurah,
          rangeEndAyah: endAyah,
          nachat: MUSHAF_TRACKING_ACTIONS[mode],
          tikrar,
          ...(durationSec !== undefined ? { durationSec } : {}),
        },
      });

      if (tagged.count !== 1) {
        return NextResponse.json(
          { error: "ACTIVITY_NOT_FOUND" },
          { status: 404 },
        );
      }

      return NextResponse.json({ activityId, mode, tagged: true });
    }

    if (body.intent === "start" || body.intent === "complete") {
      const adaa = body.adaa;

      if (
        Object.prototype.hasOwnProperty.call(body, "alsoTrackAction") ||
        (adaa !== undefined &&
          (
            body.intent !== "complete" ||
            (adaa !== "tarteel1" &&
              adaa !== "tarteel2" &&
              adaa !== "silence")
          ))
      ) {
        return NextResponse.json(
          { error: "INVALID_ADAA" },
          { status: 400 },
        );
      }

      if (
        typeof body.learnerId !== "string" ||
        body.learnerId.length === 0 ||
        body.learnerId.length > 128 ||
        typeof body.action !== "string" ||
        !TASK_ACTIONS.includes(body.action as TaskAction) ||
        !Array.isArray(body.ayahIds) ||
        body.ayahIds.length === 0 ||
        body.ayahIds.length > 6236 ||
        !body.ayahIds.every(
          (id) => typeof id === "number" && Number.isInteger(id) && id > 0,
        )
      ) {
        return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
      }

      const ayahIds = [...new Set(body.ayahIds as number[])];
      const unknownAyahIds = await engine.findUnknownAyahIds(ayahIds);
      if (unknownAyahIds.length > 0) {
        return NextResponse.json(
          { error: "UNKNOWN_AYAH_IDS", ayahIds: unknownAyahIds },
          { status: 400 },
        );
      }

      const pageMetadataResult = parsePageLineMetadata(body, ayahIds);

      if (pageMetadataResult.invalid) {
        return NextResponse.json(
          { error: "INVALID_PAGE_LINE_METADATA" },
          { status: 400 },
        );
      }

      const pageMetadata = pageMetadataResult.metadata;
      const pageFraction = pageMetadata?.fraction ?? null;
      const startedAt = new Date();
      const goals = await engine.listGoals(user.id, body.learnerId);
      const compatibleGoals = selectCompatibleProgressGoals(
        goals,
        body.action as TaskAction,
        startedAt,
        pageFraction,
      );

      // L'activité reste unique. Son objectif principal est enregistré
      // dans Activity.goalId ; les objectifs supplémentaires reçoivent
      // chacun leur propre ProgressRecord lors de la finalisation.
      const selectedGoal = compatibleGoals[0] ?? null;

      const requestedRiwayaId =
        typeof body.riwayaId === "number" &&
        Number.isInteger(body.riwayaId) &&
        body.riwayaId > 0
          ? body.riwayaId
          : undefined;

      if (body.riwayaId != null && requestedRiwayaId === undefined) {
        return NextResponse.json(
          { error: "INVALID_RIWAYA_ID" },
          { status: 400 },
        );
      }

      const goalRiwayaId = selectedGoal?.riwayaId ?? undefined;

      if (
        goalRiwayaId !== undefined &&
        requestedRiwayaId !== undefined &&
        requestedRiwayaId !== goalRiwayaId
      ) {
        return NextResponse.json(
          { error: "ACTIVITY_RIWAYA_GOAL_MISMATCH" },
          { status: 400 },
        );
      }

      const riwayaId = goalRiwayaId ?? requestedRiwayaId;

      if (
        typeof riwayaId !== "number" ||
        !Number.isInteger(riwayaId) ||
        riwayaId <= 0
      ) {
        return NextResponse.json(
          { error: "RIWAYA_REQUIRED" },
          { status: 400 },
        );
      }

      const tariqId =
        typeof body.tariqId === "number" &&
        Number.isInteger(body.tariqId) &&
        body.tariqId > 0
          ? body.tariqId
          : undefined;

      const wajhId =
        typeof body.wajhId === "number" &&
        Number.isInteger(body.wajhId) &&
        body.wajhId > 0
          ? body.wajhId
          : undefined;

      if (body.wajhId != null && wajhId === undefined) {
        return NextResponse.json({ error: "INVALID_WAJH_ID" }, { status: 400 });
      }

      if (wajhId !== undefined) {
        const selectedWajh = await prisma.wajh.findUnique({
          where: { id: wajhId },
          select: { tariqId: true },
        });
        if (
          !selectedWajh ||
          tariqId === undefined ||
          selectedWajh.tariqId !== tariqId
        ) {
          return NextResponse.json(
            { error: "INVALID_WAJH_TARIQ" },
            { status: 400 },
          );
        }
      }

      if (wajhId !== undefined) {
        if (tariqId === undefined) {
          return NextResponse.json({ error: "TARIQ_REQUIRED_FOR_WAJH" }, { status: 400 });
        }

        const matchingWajh = await prisma.wajh.findFirst({
          where: { id: wajhId, tariqId },
          select: { id: true },
        });

        if (!matchingWajh) {
          return NextResponse.json({ error: "WAJH_TARIQ_MISMATCH" }, { status: 400 });
        }
      }

      const created = await engine.startActivity(user.id, {
        learnerId: body.learnerId,
        action: body.action as TaskAction,
        nachat: body.action as TaskAction,
        startedAt,
        ...(selectedGoal ? { goalId: selectedGoal.id } : {}),
        riwayaId,
        ...(adaa !== undefined ? { adaa } : {}),
        ...(tariqId !== undefined ? { tariqId } : {}),
        ...(wajhId !== undefined ? { wajhId } : {}),
      });

      const activityId = (created as { id?: unknown } | null)?.id;
      if (typeof activityId !== "string" || activityId.length === 0) {
        throw new Error("Activity creation did not return an id");
      }

      await engine.recordActivityAyahTraces(user.id, {
        learnerId: body.learnerId,
        activityId,
        ayahIds,
        ...(pageMetadata
          ? {
              lineNumbersByAyah: pageMetadata.lineNumbersByAyah,
              pageLineCount: pageMetadata.pageLineCount,
              pageNumber: pageMetadata.pageNumber,
            }
          : {}),
      });

      if (body.intent === "complete") {
        await engine.finishActivity(user.id, {
          learnerId: body.learnerId,
          activityId,
          status: "completed",
        });

        if (selectedGoal) {
          const unit = selectedGoal.unit as "ayah" | "page";
          const quantity =
            unit === "page" ? pageFraction : ayahIds.length;

          if (quantity === null) {
            throw new Error("Page fraction is required for page goal");
          }

          await engine.recordActivityResult(
            body.learnerId,
            {
              activityId,
              status: "completed",
              quantity,
              unit,
            },
            startedAt,
          );
        }

        for (const goal of compatibleGoals) {
          if (goal.id === selectedGoal?.id) continue;

          const unit = goal.unit as "ayah" | "page";
          const quantity =
            unit === "page" ? pageFraction : ayahIds.length;

          if (quantity === null) continue;

          await engine.recordAdditionalGoalProgress(
            user.id,
            body.learnerId,
            goal.id,
            {
              activityId,
              quantity,
              unit,
            },
            startedAt,
          );
        }
      }

      return NextResponse.json(
        {
          activityId,
          adaa: adaa ?? null,
          learnerId: body.learnerId,
          action: body.action,
          goalId: selectedGoal?.id ?? null,
          ayahIds,
          startedAt: startedAt.toISOString(),
          status: body.intent === "complete" ? "completed" : "started",
        },
        { status: 201 },
      );
    }

    if (body.intent === "finish") {
      const adaa = body.adaa;

      if (
        adaa !== undefined &&
        adaa !== "tarteel1" &&
        adaa !== "tarteel2" &&
        adaa !== "silence"
      ) {
        return NextResponse.json(
          { error: "INVALID_ADAA" },
          { status: 400 },
        );
      }

      if (
        typeof body.learnerId !== "string" ||
        body.learnerId.length === 0 ||
        body.learnerId.length > 128 ||
        typeof body.activityId !== "string" ||
        body.activityId.length === 0 ||
        body.activityId.length > 128 ||
        typeof body.status !== "string" ||
        !FINAL_STATUSES.includes(body.status as FinalStatus)
      ) {
        return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
      }

      let finishedAyahIds: number[] = [];

      if (body.ayahIds !== undefined) {
        if (
          !Array.isArray(body.ayahIds) ||
          body.ayahIds.length === 0 ||
          body.ayahIds.length > 6236 ||
          !body.ayahIds.every(
            (id) => typeof id === "number" && Number.isInteger(id) && id > 0,
          )
        ) {
          return NextResponse.json(
            { error: "INVALID_REQUEST" },
            { status: 400 },
          );
        }

        finishedAyahIds = [...new Set(body.ayahIds as number[])];

        const unknownAyahIds =
          await engine.findUnknownAyahIds(finishedAyahIds);

        if (unknownAyahIds.length > 0) {
          return NextResponse.json(
            { error: "UNKNOWN_AYAH_IDS", ayahIds: unknownAyahIds },
            { status: 400 },
          );
        }
      }

      const pageMetadataResult = parsePageLineMetadata(
        body,
        finishedAyahIds,
      );

      if (pageMetadataResult.invalid) {
        return NextResponse.json(
          { error: "INVALID_PAGE_LINE_METADATA" },
          { status: 400 },
        );
      }

      const pageMetadata = pageMetadataResult.metadata;
      const pageFraction = pageMetadata?.fraction ?? null;

      const activityContext =
        finishedAyahIds.length > 0
          ? await engine.getActivityContext(
              user.id,
              body.learnerId,
              body.activityId,
            )
          : null;

      const compatibleGoals = activityContext
        ? selectCompatibleProgressGoals(
            await engine.listGoals(user.id, body.learnerId),
            activityContext.action,
            activityContext.startedAt,
            pageFraction,
          )
        : [];

      const linkedGoal = activityContext?.goal ?? null;

      if (finishedAyahIds.length > 0 && pageMetadata) {
        await engine.recordActivityAyahTraces(user.id, {
          learnerId: body.learnerId,
          activityId: body.activityId,
          ayahIds: finishedAyahIds,
          lineNumbersByAyah: pageMetadata.lineNumbersByAyah,
          pageLineCount: pageMetadata.pageLineCount,
          pageNumber: pageMetadata.pageNumber,
        });
      }

      const result = await engine.finishActivity(user.id, {
        learnerId: body.learnerId,
        activityId: body.activityId,
        status: body.status as FinalStatus,
        ...(adaa !== undefined ? { adaa } : {}),
      });

      if (
        finishedAyahIds.length > 0 &&
        (body.status === "completed" || body.status === "partial")
      ) {
        let recordedLinkedGoalId: string | null = null;
        let linkedUnit: "ayah" | "page" | null = null;

        if (linkedGoal?.unit === "ayah") {
          linkedUnit = "ayah";
        } else if (
          linkedGoal?.unit === "page" &&
          pageFraction !== null
        ) {
          linkedUnit = "page";
        }

        if (linkedGoal && linkedUnit) {
          const quantity =
            linkedUnit === "page" ? pageFraction : finishedAyahIds.length;

          if (quantity !== null) {
            await engine.recordActivityResult(body.learnerId, {
              activityId: body.activityId,
              status: body.status as FinalStatus,
              quantity,
              unit: linkedUnit,
            });

            recordedLinkedGoalId = linkedGoal.id;
          }
        }

        for (const goal of compatibleGoals) {
          if (goal.id === recordedLinkedGoalId) continue;
          if (goal.id === activityContext?.goalId) continue;

          const unit = goal.unit as "ayah" | "page";
          const quantity =
            unit === "page" ? pageFraction : finishedAyahIds.length;

          if (quantity === null) continue;

          await engine.recordAdditionalGoalProgress(
            user.id,
            body.learnerId,
            goal.id,
            {
              activityId: body.activityId,
              quantity,
              unit,
            },
          );
        }
      }

      return NextResponse.json(result);
    }

    return NextResponse.json({ error: "INVALID_INTENT" }, { status: 400 });
  } catch (error) {
    return respondToError(error);
  }
}
