import {
  LearnerRepository,
  MushafActionEventRepository,
  prisma,
} from "@irtaki/persistence";
import { getAuthenticatedUserFromRequest } from "@/auth/http/get-authenticated-user";

const MAX_REFERENCES = 100;
const MAX_DETAILS_LENGTH = 10_000;

type AyahReference = {
  reference: string;
  surahNumber: number;
  ayahNumber: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function parseReferences(value: unknown): AyahReference[] | null {
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.length > MAX_REFERENCES ||
    !value.every((item) => typeof item === "string")
  ) {
    return null;
  }

  const unique = [...new Set(value)];
  const references: AyahReference[] = [];

  for (const rawReference of unique) {
    const reference = rawReference.trim();
    const match = reference.match(/^(\d{1,3}):(\d{1,3})$/);

    if (!match) {
      return null;
    }

    const surahNumber = Number(match[1]);
    const ayahNumber = Number(match[2]);

    if (
      !Number.isInteger(surahNumber) ||
      surahNumber < 1 ||
      surahNumber > 114 ||
      !Number.isInteger(ayahNumber) ||
      ayahNumber < 1 ||
      ayahNumber > 286
    ) {
      return null;
    }

    references.push({
      reference: `${surahNumber}:${ayahNumber}`,
      surahNumber,
      ayahNumber,
    });
  }

  return references;
}

function optionalString(
  value: unknown,
  maxLength: number,
): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;

  if (typeof value !== "string" || value.length > maxLength) {
    return undefined;
  }

  return value;
}

async function verifyOwnedLearner(
  learnerId: string,
  userId: string,
) {
  const repository = new LearnerRepository();
  return repository.findById(learnerId, userId);
}

export async function GET(request: Request) {
  try {
    const user = await getAuthenticatedUserFromRequest(request);

    if (!user) {
      return Response.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }

    const url = new URL(request.url);
    const learnerId = url.searchParams.get("learnerId")?.trim() ?? null;
    const rawTake = url.searchParams.get("take");
    const action = url.searchParams.get("action")?.trim() ?? null;

    if (!learnerId || !learnerId.trim() || learnerId.length > 128) {
      return Response.json(
        { error: "INVALID_LEARNER_ID" },
        { status: 400 },
      );
    }

    let take = 200;

    if (rawTake !== null) {
      take = Number(rawTake);

      if (!Number.isInteger(take) || take < 1 || take > 1000) {
        return Response.json(
          { error: "INVALID_TAKE" },
          { status: 400 },
        );
      }
    }

    if (action !== null && (!action.trim() || action.length > 100)) {
      return Response.json(
        { error: "INVALID_ACTION" },
        { status: 400 },
      );
    }

    const learner = await verifyOwnedLearner(learnerId, user.id);

    if (!learner) {
      return Response.json(
        { error: "LEARNER_NOT_FOUND" },
        { status: 404 },
      );
    }

    const repository = new MushafActionEventRepository();

    const events = await repository.findManyByLearnerId(learnerId, {
      take,
      ...(action !== null ? { action } : {}),
    });

    return Response.json({ events });
  } catch (error) {
    console.error("[mushaf/action-journal][GET]", error);
    return Response.json(
      { error: "INTERNAL_SERVER_ERROR" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUserFromRequest(request);

    if (!user) {
      return Response.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "INVALID_JSON" }, { status: 400 });
    }

    if (!isRecord(body)) {
      return Response.json(
        { error: "INVALID_ACTION_EVENT" },
        { status: 400 },
      );
    }

    const learnerId =
      typeof body.learnerId === "string"
        ? body.learnerId.trim()
        : body.learnerId;
    const action =
      typeof body.action === "string"
        ? body.action.trim()
        : body.action;
    const label =
      typeof body.label === "string"
        ? body.label.trim()
        : body.label;

    if (
      typeof learnerId !== "string" ||
      !learnerId.trim() ||
      learnerId.length > 128 ||
      typeof action !== "string" ||
      !action.trim() ||
      action.length > 100 ||
      typeof label !== "string" ||
      !label.trim() ||
      label.length > 500
    ) {
      return Response.json(
        { error: "INVALID_ACTION_EVENT" },
        { status: 400 },
      );
    }

    const references = parseReferences(body.references);

    if (!references) {
      return Response.json(
        { error: "INVALID_AYAH_REFERENCES" },
        { status: 400 },
      );
    }

    const details = optionalString(body.details, MAX_DETAILS_LENGTH);
    const causeId = optionalString(body.causeId, 250);
    const causeLabel = optionalString(body.causeLabel, 500);
    const color = optionalString(body.color, 100);

    if (
      details === undefined && body.details !== undefined ||
      causeId === undefined && body.causeId !== undefined ||
      causeLabel === undefined && body.causeLabel !== undefined ||
      color === undefined && body.color !== undefined
    ) {
      return Response.json(
        { error: "INVALID_ACTION_METADATA" },
        { status: 400 },
      );
    }

    let occurredAt: Date | undefined;

    if (body.occurredAt !== undefined) {
      if (typeof body.occurredAt !== "string") {
        return Response.json(
          { error: "INVALID_OCCURRED_AT" },
          { status: 400 },
        );
      }

      occurredAt = new Date(body.occurredAt);

      if (Number.isNaN(occurredAt.getTime())) {
        return Response.json(
          { error: "INVALID_OCCURRED_AT" },
          { status: 400 },
        );
      }
    }

    const learner = await verifyOwnedLearner(learnerId, user.id);

    if (!learner) {
      return Response.json(
        { error: "LEARNER_NOT_FOUND" },
        { status: 404 },
      );
    }

    const ayahs = await prisma.ayah.findMany({
      where: {
        OR: references.map((item) => ({
          surahNumber: item.surahNumber,
          number: item.ayahNumber,
        })),
      },
      select: {
        id: true,
        surahNumber: true,
        number: true,
      },
    });

    const foundReferences = new Set(
      ayahs.map((ayah) => `${ayah.surahNumber}:${ayah.number}`),
    );

    const missingReferences = references
      .filter((item) => !foundReferences.has(item.reference))
      .map((item) => item.reference);

    if (missingReferences.length > 0) {
      return Response.json(
        {
          error: "AYAH_NOT_FOUND",
          references: missingReferences,
        },
        { status: 404 },
      );
    }

    const repository = new MushafActionEventRepository();

    const event = await repository.createForLearner({
      learnerId,
      action,
      label,
      ayahIds: ayahs.map((ayah) => ayah.id),
      ...(occurredAt ? { occurredAt } : {}),
      ...(details !== undefined ? { details } : {}),
      ...(causeId !== undefined ? { causeId } : {}),
      ...(causeLabel !== undefined ? { causeLabel } : {}),
      ...(color !== undefined ? { color } : {}),
    });

    return Response.json({ event }, { status: 201 });
  } catch (error) {
    console.error("[mushaf/action-journal][POST]", error);
    return Response.json(
      { error: "INTERNAL_SERVER_ERROR" },
      { status: 500 },
    );
  }
}
