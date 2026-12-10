/**
 * Encodes one resource-name segment. Dot segments are rejected outright so a
 * caller cannot walk out of the addressed resource with `..`.
 */
export function encodeSegment(segment: string): string {
  if (segment === "." || segment === "..") {
    throw new Error(`Refusing to send a relative path segment: ${segment}`);
  }
  return encodeURIComponent(segment);
}
