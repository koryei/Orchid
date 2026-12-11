/**
 * Path-segment hardening for the Azure ARM URL builder.
 *
 * ARM path parameters are single segments, so anything that could re-decode
 * into a separator, a dot segment or a control character is rejected before
 * the value is percent-encoded into the request URL.
 */

/** Maximum number of characters accepted in a single path segment. */
export const MAX_PATH_SEGMENT = 256;

/** Characters that must never survive into a path segment. */
const SEPARATORS = new Set(["/", "\\", "?", "#"]);

/** Percent-encoded sequences that decode into a separator or dot. */
const ENCODED_DANGERS = ["%2e", "%2f", "%5c", "%00", "%25"];

/**
 * Validates and percent-encodes one path parameter.
 *
 * @throws {Error} when the value is empty, over-long, contains a control
 * character, a separator, an encoded separator, a dot segment or non-ASCII.
 */
export function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (raw.length > MAX_PATH_SEGMENT) {
    throw new Error(`Path parameter exceeds ${MAX_PATH_SEGMENT} characters`);
  }
  if (/[\r\n\0]/.test(raw)) {
    throw new Error("Path parameter must not contain CR, LF or NUL");
  }
  if (!/^[\x20-\x7e]+$/.test(raw)) {
    throw new Error("Path parameter must be printable ASCII");
  }
  for (const char of raw) {
    if (SEPARATORS.has(char)) {
      throw new Error("Path parameter must not contain a path separator, query or fragment delimiter");
    }
  }
  const lower = raw.toLowerCase();
  if (lower.includes("..")) {
    throw new Error("Path parameter must not contain a dot segment");
  }
  for (const danger of ENCODED_DANGERS) {
    if (lower.includes(danger)) {
      throw new Error(`Path parameter must not contain the encoded sequence ${danger}`);
    }
  }
  const encoded = encodeURIComponent(raw);
  if (encoded.includes("/") || encoded.toLowerCase().includes("%2f")) {
    throw new Error("Path parameter must not encode to a path separator");
  }
  return encoded;
}
