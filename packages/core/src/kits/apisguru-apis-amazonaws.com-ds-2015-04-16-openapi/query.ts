/**
 * Query-string helpers for AWS-style JSON endpoints whose operation selector
 * lives in the URL fragment (`/#X-Amz-Target=...`).
 */
import { UnsafeInputError } from "./security";

/** Keys that would pollute an object prototype if merged into the params. */
const UNSAFE_QUERY_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Longest query value accepted on the wire. */
const MAX_QUERY_VALUE_LENGTH = 2048;

/** Control characters that would allow header or request-line injection. */
const UNSAFE_QUERY_VALUE = /[\u0000-\u001f\u007f]/;

/**
 * Inserts query parameters before the `#fragment` of `path` so pagination
 * parameters stay on the wire without disturbing the operation selector.
 * `undefined` and empty values are dropped, prototype-polluting keys are
 * discarded, and oversized or control-character-bearing values are rejected so
 * a hostile token can not inject CRLF or blow up the request line.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (UNSAFE_QUERY_KEYS.has(key)) {
      continue;
    }
    if (value === undefined || value === "") {
      continue;
    }
    const text = String(value);
    if (text.length > MAX_QUERY_VALUE_LENGTH || UNSAFE_QUERY_VALUE.test(text)) {
      throw new UnsafeInputError(`Refusing unsafe query value for ${key}`);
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
