/**
 * Shared hostile-input corpus for the traversal and injection regression tests.
 * Reused by `test/traversal.test.ts` so every vector is exercised in one place.
 */

/** Path parameter values that must be rejected before a URL is built. */
export const HOSTILE_PATH_VALUES: readonly string[] = [
  "../other",
  "..",
  "a/../../b",
  "..\\windows",
  "a/b",
  "\\a",
  "http://evil.test",
  "%2e%2e/escape",
];

/** Query values that must be percent-encoded rather than interpreted. */
export const HOSTILE_QUERY_VALUES: readonly string[] = [
  "a&b=c#frag",
  "../../etc/passwd",
  "%00null",
  "line\r\nbreak",
  "<script>alert(1)</script>",
];

/** Header values that must be rejected because of CRLF injection. */
export const HOSTILE_HEADER_VALUES: readonly string[] = ["a\r\nInjected: 1", "a\nInjected: 1", "a\rb"];
