import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ page: string }> },
) {
  const { page: pageParam } = await context.params;

  if (!/^\d{1,3}$/.test(pageParam)) {
    return new Response("Invalid page", { status: 400 });
  }

  const page = Number(pageParam);

  if (!Number.isInteger(page) || page < 1 || page > 604) {
    return new Response("Page not found", { status: 404 });
  }

  const filename = `page-${String(page).padStart(3, "0")}.json`;

  const filepath = join(
    process.cwd(),
    "storage",
    "mushaf",
    "page-images",
    "warsh-ahkamlq-v2-line-segments",
    filename,
  );

  try {
    const content = await readFile(filepath, "utf8");

    return new Response(content, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch {
    return new Response("Warsh image data not found", {
      status: 404,
    });
  }
}
