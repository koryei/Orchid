/**
 * Path-segment encoding primitives shared by the SDK request builder.
 *
 * Google APIs accept `:` `@` `$` `+` `,` `=` unencoded inside a path segment
 * (resource ids such as `1:123:android:abc` rely on it), so they are preserved
 * while everything else is percent-encoded. Values that could escape the
 * intended path (`..`, `/`, `\`) or inject headers/CRLF are rejected outright.
 */

const UNSAFE_CHARS = /[\r\n\0]/;

const PRESERVED: ReadonlyArray<readonly [RegExp, string]> = [
  [/%3A/gi, ":"],
  [/%40/gi, "@"],
  [/%24/gi, "$"],
  [/%2B/gi, "+"],
  [/%2C/gi, ","],
  [/%3D/gi, "="],
];

/** Percent-encodes one path segment, rejecting traversal and control characters. */
export function encodePathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (value.includes("..") || value.includes("/") || value.includes("\\") || UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  let encoded = encodeURIComponent(value);
  for (const [pattern, replacement] of PRESERVED) {
    encoded = encoded.replace(pattern, replacement);
  }
  return encoded;
}

/** Encodes a resource name (`projects/1/apps/a`) keeping `/` as the separator. */
export function encodeResourcePath(value: string): string {
  if (value.length === 0 || UNSAFE_CHARS.test(value) || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  const segments = value.split("/").filter((segment) => segment.length > 0);
  if (segments.length === 0) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  for (const segment of segments) {
    if (segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: ${value}`);
    }
  }
  return segments.map(encodePathSegment).join("/");
}

/** Returns the value unchanged unless it contains CRLF/NUL header injection. */
export function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe characters in header ${name}`);
  }
  return value;
}
