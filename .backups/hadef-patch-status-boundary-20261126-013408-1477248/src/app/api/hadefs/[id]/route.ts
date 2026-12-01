import { NextResponse } from "next/server";

import { getAuthenticatedUserFromRequest } from "@/auth/http/get-authenticated-user";
import { HadefService } from "@/application/hadef/hadef-service";

import { hadefApiError } from "../hadef-api-utils";

type RouteContext = {
  params: Promise<{ id: string }>;
};

function getLearnerId(request: Request): string | null {
  return new URL(request.url).searchParams.get("learnerId");
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const user = await getAuthenticatedUserFromRequest(request);

    if (!user) {
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }

    const learnerId = getLearnerId(request);

    if (!learnerId?.trim()) {
      return NextResponse.json({ error: "LEARNER_ID_REQUIRED" }, { status: 400 });
    }

    const { id } = await context.params;
    const hadef = await new HadefService().get(user.id, learnerId, id);

    if (!hadef) {
      return NextResponse.json({ error: "HADEF_NOT_FOUND" }, { status: 404 });
    }

    return NextResponse.json({ hadef });
  } catch (error) {
    return hadefApiError(error, "get");
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await getAuthenticatedUserFromRequest(request);

    if (!user) {
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }

    const learnerId = getLearnerId(request);

    if (!learnerId?.trim()) {
      return NextResponse.json({ error: "LEARNER_ID_REQUIRED" }, { status: 400 });
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
    }

    if (
      typeof body !== "object" ||
      body === null ||
      Array.isArray(body) ||
      typeof (body as Record<string, unknown>).status !== "string"
    ) {
      return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
    }

    const { id } = await context.params;
    const status = (body as Record<string, unknown>).status as
      | "draft"
      | "active"
      | "paused"
      | "completed"
      | "cancelled"
      | "archived";

    const hadef = await new HadefService().updateStatus(
      user.id,
      learnerId,
      id,
      status,
    );

    return NextResponse.json({ hadef });
  } catch (error) {
    return hadefApiError(error, "update-status");
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const user = await getAuthenticatedUserFromRequest(request);

    if (!user) {
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }

    const learnerId = getLearnerId(request);

    if (!learnerId?.trim()) {
      return NextResponse.json({ error: "LEARNER_ID_REQUIRED" }, { status: 400 });
    }

    const { id } = await context.params;

    await new HadefService().delete(user.id, learnerId, id);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return hadefApiError(error, "delete");
  }
}
