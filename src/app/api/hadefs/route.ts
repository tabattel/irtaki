import { NextResponse } from "next/server";

import { getAuthenticatedUserFromRequest } from "@/auth/http/get-authenticated-user";
import { HadefService } from "@/application/hadef/hadef-service";

import {
  hadefApiError,
  parseCreateHadefInput,
} from "./hadef-api-utils";

export async function GET(request: Request) {
  try {
    const user = await getAuthenticatedUserFromRequest(request);

    if (!user) {
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }

    const learnerId = new URL(request.url).searchParams.get("learnerId");

    if (!learnerId?.trim()) {
      return NextResponse.json({ error: "LEARNER_ID_REQUIRED" }, { status: 400 });
    }

    const hadefs = await new HadefService().list(user.id, learnerId);

    return NextResponse.json({ hadefs });
  } catch (error) {
    return hadefApiError(error, "list");
  }
}

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUserFromRequest(request);

    if (!user) {
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
    }

    const input = parseCreateHadefInput(body);

    if (!input) {
      return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
    }

    const hadef = await new HadefService().create(user.id, input);

    return NextResponse.json({ hadef }, { status: 201 });
  } catch (error) {
    return hadefApiError(error, "create");
  }
}
