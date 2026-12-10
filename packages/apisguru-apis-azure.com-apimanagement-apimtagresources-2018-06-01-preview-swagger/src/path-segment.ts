/**
 * Path-parameter hardening shared by the SDK client.
 *
 * Values are percent-encoded so they can never escape their URL segment, and
 * traversal sequences are rejected outright before encoding.
 */

/** Encode one OpenAPI path parameter, rejecting empty or traversal values. */
export function encodePathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value.includes("..") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}
