/**
 * Query-string helpers for AWS-style JSON endpoints whose operation selector
 * lives in the URL fragment (`/#X-Amz-Target=...`).
 */

/** Longest query value accepted from a caller. */
export const MAX_QUERY_VALUE_LENGTH = 2_048;

/**
 * Refuses query values that could smuggle a second parameter or a header
 * once the URL is forwarded upstream (CR, LF, NUL and other control bytes).
 */
export function assertSafeQueryValue(key: string, value: string): void {
  if (/[\0\r\n\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Refusing query parameter "${key}" with control characters`);
  }
  if (value.length > MAX_QUERY_VALUE_LENGTH) {
    throw new Error(`Refusing query parameter "${key}" longer than ${MAX_QUERY_VALUE_LENGTH} characters`);
  }
}

/**
 * Inserts query parameters before the `#fragment` of `path` so pagination
 * parameters stay on the wire without disturbing the operation selector.
 * `undefined` and empty values are dropped; the rest are validated first.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    const text = String(value);
    assertSafeQueryValue(key, text);
    entries.push([key, text]);
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}
