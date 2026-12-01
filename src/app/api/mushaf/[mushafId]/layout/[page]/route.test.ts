import { describe, expect, it } from "vitest";

import { GET } from "./route";

describe("GET /api/mushaf/[mushafId]/layout/[page]", () => {
  it("returns layout for Hafs (mushafId=2)", async () => {
    const response = await GET(new Request("http://localhost"), {
      params: Promise.resolve({ mushafId: "2", page: "604" }),
    });

    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      mushafId: number;
      page: number;
      lines: unknown[];
    };
    expect(body.mushafId).toBe(2);
    expect(body.page).toBe(604);
    expect(body.lines.length).toBeGreaterThan(0);
  });

  it("returns layout for Warsh (mushafId=4)", async () => {
    const response = await GET(new Request("http://localhost"), {
      params: Promise.resolve({ mushafId: "4", page: "604" }),
    });

    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      mushafId: number;
      page: number;
      lines: unknown[];
    };
    expect(body.mushafId).toBe(4);
    expect(body.page).toBe(604);
    expect(body.lines.length).toBe(15);
  });

  it("returns 404 for unsupported mushafId", async () => {
    const response = await GET(new Request("http://localhost"), {
      params: Promise.resolve({ mushafId: "3", page: "1" }),
    });

    expect(response.status).toBe(404);
  });
});
