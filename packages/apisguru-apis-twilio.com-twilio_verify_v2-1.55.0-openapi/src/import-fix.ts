/**
 * Header policy for every outbound request.
 *
 * Header names are restricted to the RFC 7230 token alphabet and values may
 * never contain CR, LF or NUL, so a caller-supplied header (or a credential)
 * can never terminate the header block and inject a request of its own.
 */

/** RFC 7230 `token` alphabet accepted for header names. */
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** Anything that would end a header line. */
const HEADER_TERMINATORS = /[\r\n\u0000]/;

/** Validate a header name, throwing on anything outside the token alphabet. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Validate a header value, throwing on CR, LF or NUL. */
export function sanitizeHeaderValue(value: string): string {
  if (HEADER_TERMINATORS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}
