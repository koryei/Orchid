/**
 * Header-injection guards.
 *
 * Header names and values are attacker-influenced (callers pass custom
 * headers), so CRLF sequences, control characters and invalid token
 * characters are rejected before a `Headers` object is built.
 */

/** RFC 7230 token characters allowed in a header name. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Control characters forbidden in a header value (horizontal tab allowed). */
const HEADER_VALUE = /[\u0000-\u0008\u000a-\u001f\u007f]/;

/** Validates a header name. @throws Error when it is not a legal token. */
export function assertSafeHeaderName(name: string): void {
  if (name.length === 0 || name.length > 128 || !HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
}

/**
 * Validates a header value: no CR, LF, NUL or other control characters
 * (except horizontal tab), and a bounded length.
 *
 * @throws Error when the value could inject a second header or request line.
 */
export function assertSafeHeaderValue(value: string): void {
  if (value.length > 8192) throw new Error("Header value is too long");
  if (HEADER_VALUE.test(value)) throw new Error("Header value contains control characters");
}

/** Validates one header pair. */
export function assertSafeHeader(name: string, value: string): void {
  assertSafeHeaderName(name);
  assertSafeHeaderValue(value);
}
