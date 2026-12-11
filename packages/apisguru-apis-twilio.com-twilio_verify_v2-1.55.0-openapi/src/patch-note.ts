/**
 * Red-team patch notes.
 *
 * The catalogue of hostile input vectors this package defends against. It is
 * shared by the SDK guards (`./security`) and by the exploit regression suite
 * (`test/redteam.test.ts`) so a vector can never be fixed in one place while
 * being forgotten in the other.
 */

/** Object keys that would rewrite a prototype if merged into a payload. */
export const POLLUTION_KEYS: readonly string[] = ["__proto__", "prototype", "constructor"];

/** Path segments that try to escape the endpoint template. */
export const PATH_TRAVERSAL_VECTORS: readonly string[] = [
  "../etc/passwd",
  "..%2f..%2fetc",
  "%2e%2e%2fsecret",
  "..\\windows",
  "a%5c..%5cb",
  "//evil.test/v2",
];

/** Characters that terminate a header line or a form field. */
export const CRLF_VECTORS: readonly string[] = ["\r\n", "\n", "\r", "\u0000"];

/** Origin-override attempts that must never leave the configured origin. */
export const SSRF_VECTORS: readonly string[] = [
  "javascript:alert(1)",
  "file:///etc/passwd",
  "ftp://example.test",
  "gopher://example.test",
];

/** True when a string carries a header/field terminator. */
export function hasCrlf(value: string): boolean {
  return CRLF_VECTORS.some((vector) => value.includes(vector));
}
