/**
 * Query-string helpers for AWS-style JSON endpoints whose operation selector
 * lives in the URL fragment (`/#X-Amz-Target=...`).
 */

/** Keys that could pollute an object prototype downstream. */
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Inserts query parameters before the `#fragment` of `path` so pagination
 * parameters stay on the wire without disturbing the operation selector.
 * `undefined` and empty values are dropped.
 *
 * Hostile keys (prototype-pollution names) and values carrying CRLF or other
 * control characters are refused rather than encoded onto the wire.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (DANGEROUS_KEYS.has(key)) {
      throw new Error("Refusing a query parameter with a forbidden key");
    }
    if (value === undefined || value === "") {
      continue;
    }
    const encodedKey = String(key);
    const encodedValue = String(value);
    if (/[\u0000-\u001f\u007f]/.test(encodedKey) || /[\u0000-\u001f\u007f]/.test(encodedValue)) {
      throw new Error("Refusing a query parameter with control characters");
    }
    entries.push([encodedKey, encodedValue]);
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
