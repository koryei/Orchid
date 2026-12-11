/**
 * Query-string helpers for AWS-style JSON endpoints whose operation selector
 * lives in the URL fragment (`/#X-Amz-Target=...`).
 */
import { UnsafeRequestError, isForbiddenKey } from "./sanitize";

/** Maximum length of one query value. */
const MAX_QUERY_VALUE_LENGTH = 2048;

/**
 * Inserts query parameters before the `#fragment` of `path` so pagination
 * parameters stay on the wire without disturbing the operation selector.
 * `undefined` and empty values are dropped; unsafe names or values are refused.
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
    if (isForbiddenKey(key) || !/^[A-Za-z][A-Za-z0-9_.-]*$/.test(key)) {
      throw new UnsafeRequestError("Refusing an unsafe query parameter name");
    }
    const text = String(value);
    if (text.length > MAX_QUERY_VALUE_LENGTH) {
      throw new UnsafeRequestError(`Refusing an oversized query value for "${key}"`);
    }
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
