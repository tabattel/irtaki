import { NextResponse } from "next/server";

import { getAuthenticatedUserFromRequest } from "@/auth/http/get-authenticated-user";
import {
  HadefService,
  type CreateHadefReminderInput,
} from "@/application/hadef/hadef-service";

import { hadefApiError } from "../../hadef-api-utils";

type RouteContext = {
  params: Promise<{ id: string }>;
};

const WEEKDAYS = [
  "monday", "tuesday", "wednesday", "thursday",
  "friday", "saturday", "sunday",
] as const;

function parseReminderInput(value: unknown): CreateHadefReminderInput | null {
  if (
    typeof value !== "object" ||
    value === null ||
    Array.isArray(value)
  ) {
    return null;
  }

  const body = value as Record<string, unknown>;

  if (
    typeof body.timeOfDay !== "string" ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(body.timeOfDay)
  ) {
    return null;
  }

  if (
    body.enabled !== undefined &&
    typeof body.enabled !== "boolean"
  ) {
    return null;
  }

  if (
    body.weekdays !== undefined &&
    (
      !Array.isArray(body.weekdays) ||
      !body.weekdays.every(
        (day) =>
          typeof day === "string" &&
          WEEKDAYS.includes(day as (typeof WEEKDAYS)[number]),
      )
    )
  ) {
    return null;
  }

  if (
    body.channel !== undefined &&
    body.channel !== "in_app" &&
    body.channel !== "push"
  ) {
    return null;
  }

  if (
    body.message !== undefined &&
    body.message !== null &&
    typeof body.message !== "string"
  ) {
    return null;
  }

  return {
    timeOfDay: body.timeOfDay,
    enabled: body.enabled as boolean | undefined,
    weekdays: body.weekdays as CreateHadefReminderInput["weekdays"],
    channel: body.channel as CreateHadefReminderInput["channel"],
    message: body.message as string | null | undefined,
  };
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const user = await getAuthenticatedUserFromRequest(request);

    if (!user) {
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }

    const learnerId = new URL(request.url).searchParams.get("learnerId");

    if (!learnerId?.trim()) {
      return NextResponse.json(
        { error: "LEARNER_ID_REQUIRED" },
        { status: 400 },
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "INVALID_REQUEST" },
        { status: 400 },
      );
    }

    const input = parseReminderInput(body);

    if (!input) {
      return NextResponse.json(
        { error: "INVALID_REQUEST" },
        { status: 400 },
      );
    }

    const { id } = await context.params;

    const reminder = await new HadefService().createReminder(
      user.id,
      learnerId,
      id,
      input,
    );

    return NextResponse.json({ reminder }, { status: 201 });
  } catch (error) {
    return hadefApiError(error, "create-reminder");
  }
}
