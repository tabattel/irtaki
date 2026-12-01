import { getAllAyahs } from "@/application/ayah/get-all-ayahs";
import { parseOptionalMushafId } from "@/application/ayah/parse-mushaf-id";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const mushafId = parseOptionalMushafId(request);

  if (mushafId === null) {
    return NextResponse.json(
      { error: "Invalid mushafId" },
      { status: 400 },
    );
  }

  const ayahs = await getAllAyahs(mushafId);

  return NextResponse.json({
    data: ayahs,
  });
}
