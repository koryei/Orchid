/**
 * Percent-encodes one path segment.
 *
 * Encoding is the traversal guard: `/`, `\` and other separators become
 * `%2F`, `%5C`, ... so a hostile value can never add path segments. Values that
 * already smuggle a dot-segment (raw or pre-encoded) are refused outright.
 */
export function encodePathSegment(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || /%2e/i.test(raw) || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}
