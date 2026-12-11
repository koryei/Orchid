/**
 * Query-string helpers for AWS-style JSON endpoints whose operation selector
 * lives in the URL fragment (`/#X-Amz-Target=...`).
 */
import { isDangerousKey } from "./security";

/** Control characters that would split a request line or header. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/**
 * Inserts query parameters before the `#fragment` of `path` so pagination
 * parameters stay on the wire without disturbing the operation selector.
 * `undefined` and empty values are dropped, prototype keys are ignored and
 * control characters are rejected.
 *
 * @throws Error when a key or value carries CR/LF or another control char.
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
    if (isDangerousKey(key)) {
      continue;
    }
    const text = String(value);
    if (CONTROL_CHARS.test(key) || CONTROL_CHARS.test(text)) {
      throw new Error("Refusing to append a query parameter with control characters");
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
