/**
 * Path-segment hardening for the Azure ARM URL builder.
 *
 * ARM path parameters are single segments, so anything that could re-decode
 * into a separator, a dot segment or a control character is rejected before
 * the value is percent-encoded into the request URL.
 */

/** Maximum number of characters accepted in a single path segment. */
const MAX = 256;

/** Percent-encoded sequences that decode into a separator, a dot or a NUL. */
const DANGER = ["%2e", "%2f", "%5c", "%00", "%25"];

/**
 * Validates and percent-encodes one path parameter.
 *
 * @throws {Error} when the value is empty, over-long, not printable ASCII,
 * contains a separator, a dot segment or an encoded danger sequence.
 */
export function enc(raw: string): string {
  if (raw.length === 0 || raw.length > MAX) {
    throw new Error(`Path parameter must be 1-${MAX} characters`);
  }
  if (!/^[\x20-\x7e]+$/.test(raw)) {
    throw new Error("Path parameter must be printable ASCII");
  }
  const low = raw.toLowerCase();
  if (/[/\\?#]/.test(raw)) {
    throw new Error("Path parameter must not contain a separator");
  }
  if (low.includes("..")) {
    throw new Error("Path parameter must not contain a dot segment");
  }
  for (const danger of DANGER) {
    if (low.includes(danger)) {
      throw new Error(`Path parameter must not contain ${danger}`);
    }
  }
  return encodeURIComponent(raw);
}
