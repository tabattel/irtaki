import { NextResponse } from "next/server";

import { getAuthenticatedUserFromRequest } from "@/auth/http/get-authenticated-user";
import { HadefService } from "@/application/hadef/hadef-service";

import { hadefApiError } from "../../../hadef-api-utils";

type RouteContext = {
  params: Promise<{ id: string }>;
};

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

    const { id } = await context.params;

    const result = await new HadefService().synchronizeProgress(
      user.id,
      learnerId,
      id,
    );

    return NextResponse.json({ result });
  } catch (error) {
    return hadefApiError(error, "synchronize-progress");
  }
}
