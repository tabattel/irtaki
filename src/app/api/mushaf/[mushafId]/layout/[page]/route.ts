import { NextResponse } from "next/server";

import { loadMushafPageLayout } from "@/lib/mushaf/layout/load-layout";

export async function GET(
  _request: Request,
  {
    params,
  }: {
    params: Promise<{
      mushafId: string;
      page: string;
    }>;
  },
) {
  const { mushafId, page } = await params;

  const mushafIdNumber = Number(mushafId);
  const pageNumber = Number(page);

  if (!Number.isInteger(mushafIdNumber) || mushafIdNumber < 1) {
    return NextResponse.json({ error: "Invalid Mushaf." }, { status: 400 });
  }

  if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > 604) {
    return NextResponse.json(
      { error: "Invalid Mushaf page." },
      { status: 400 },
    );
  }

  // Validated layouts:
  // 2 = Quranpedia Mushaf Hafs, 4 = KFGQPC Warsh V30.
  if (mushafIdNumber !== 2 && mushafIdNumber !== 4) {
    return NextResponse.json(
      { error: "Mushaf layout not available." },
      { status: 404 },
    );
  }

  try {
    const layout = await loadMushafPageLayout(pageNumber, mushafIdNumber);

    return NextResponse.json({
      mushafId: mushafIdNumber,
      ...layout,
    });
  } catch {
    return NextResponse.json(
      { error: "Mushaf layout not found." },
      { status: 404 },
    );
  }
}
