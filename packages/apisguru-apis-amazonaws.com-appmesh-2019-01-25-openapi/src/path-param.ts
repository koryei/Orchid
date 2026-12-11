/**
 * Segment rules shared by the path-parameter validator and the MCP schemas.
 */

/** Characters that let a value escape its URL segment: separators, delimiters, encoding. */
export const UNSAFE_SEGMENT_CHARS = /[/\\?#%]/;

/** Characters that terminate a header line or hide bytes inside a segment. */
export const CONTROL_CHARS = /[\r\n\u0000\u000b\u000c\u2028\u2029]/;

/** True when `value` would escape its URL segment once the server decodes it. */
export function hasUnsafeSegment(value: string): boolean {
  return value === "." || value === ".." || UNSAFE_SEGMENT_CHARS.test(value) || CONTROL_CHARS.test(value);
}
