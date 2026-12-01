/**
 * Parses an optional positive integer `mushafId` query parameter from a request URL.
 * Returns `undefined` when omitted, or `null` when present but invalid.
 */
export function parseOptionalMushafId(request: Request): number | undefined | null {
  const raw = new URL(request.url).searchParams.get("mushafId");

  if (raw === null) {
    return undefined;
  }

  if (!/^\d+$/.test(raw)) {
    return null;
  }

  const parsed = Number(raw);

  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    return null;
  }

  return parsed;
}
