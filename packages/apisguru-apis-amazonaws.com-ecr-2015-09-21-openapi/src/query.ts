/**
 * Query-string helpers for AWS-style JSON endpoints whose operation selector
 * lives in the URL fragment (`/#X-Amz-Target=...`).
 */

const FORBIDDEN_QUERY_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/;

/**
 * Inserts query parameters before the `#fragment` of `path` so pagination
 * parameters stay on the wire without disturbing the operation selector.
 * `undefined` and empty values are dropped, prototype keys are skipped and
 * control characters are refused.
 *
 * @throws Error when a key or value carries control characters.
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
    if (FORBIDDEN_QUERY_KEYS.has(key)) {
      continue;
    }
    const text = String(value);
    if (CONTROL_CHAR_RE.test(key) || CONTROL_CHAR_RE.test(text)) {
      throw new Error(`Refusing to send query parameter ${key} with control characters`);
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
