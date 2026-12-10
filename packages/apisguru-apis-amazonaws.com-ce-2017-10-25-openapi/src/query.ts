/**
 * Query-string helpers for AWS-style JSON endpoints whose operation selector
 * lives in the URL fragment (`/#X-Amz-Target=...`).
 */
import { UnsafeInputError, hasControlChars, isBlockedKey } from "./security";

/** Maximum length of a single query key or value. */
const MAX_QUERY_PART_LENGTH = 8192;

/**
 * Inserts query parameters before the `#fragment` of `path` so pagination
 * parameters stay on the wire without disturbing the operation selector.
 * `undefined` and empty values are dropped, prototype-polluting keys are
 * ignored, and values with control characters are rejected.
 *
 * @throws UnsafeInputError when a key or value is hostile.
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
    if (isBlockedKey(key)) {
      continue;
    }
    const text = String(value);
    if (hasControlChars(key) || hasControlChars(text)) {
      throw new UnsafeInputError(`Refusing to append query parameter "${key}" with control characters`);
    }
    if (key.length > MAX_QUERY_PART_LENGTH || text.length > MAX_QUERY_PART_LENGTH) {
      throw new UnsafeInputError(`Refusing to append oversized query parameter "${key}"`);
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
