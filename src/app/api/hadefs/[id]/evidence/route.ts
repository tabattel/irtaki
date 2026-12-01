import { NextResponse } from "next/server";

import { getAuthenticatedUserFromRequest } from "@/auth/http/get-authenticated-user";
import { HadefService } from "@/application/hadef/hadef-service";

import { hadefApiError } from "../../hadef-api-utils";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  try {
    const user = await getAuthenticatedUserFromRequest(request);

    if (!user) {
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }

    const params = new URL(request.url).searchParams;
    const learnerId = params.get("learnerId");
    const fromValue = params.get("from");
    const toValue = params.get("to");

    if (!learnerId?.trim()) {
      return NextResponse.json(
        { error: "LEARNER_ID_REQUIRED" },
        { status: 400 },
      );
    }

    if (!fromValue || !toValue) {
      return NextResponse.json(
        { error: "FROM_AND_TO_REQUIRED" },
        { status: 400 },
      );
    }

    const from = new Date(fromValue);
    const to = new Date(toValue);

    if (
      Number.isNaN(from.getTime()) ||
      Number.isNaN(to.getTime()) ||
      from >= to
    ) {
      return NextResponse.json(
        { error: "INVALID_DATE_RANGE" },
        { status: 400 },
      );
    }

    const { id } = await context.params;

    const evidence = await new HadefService().getDailyEvidence(
      user.id,
      learnerId,
      id,
      from,
      to,
    );

    return NextResponse.json({ evidence });
  } catch (error) {
    return hadefApiError(error, "daily-evidence");
  }
}
