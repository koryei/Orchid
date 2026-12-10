/**
 * Path-segment sanitisation shared by the Miataru SDK client.
 *
 * OpenAPI path parameters are interpolated into request URLs, so every value is
 * validated (no empty segment, no `..` traversal, no control characters or
 * backslashes) and percent-encoded before it reaches the network layer.
 */
export function sanitizePathSegment(value: string): string {
  if (value.length === 0 || /[\\\u0000-\u001f\u007f]/.test(value) || value.includes("..")) {
    throw new Error("Invalid path segment");
  }
  return encodeURIComponent(value);
}
