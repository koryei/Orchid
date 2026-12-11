/**
 * Shared hostile-payload fixtures for the red-team regression suite.
 * Payloads are built through JSON.parse so malformed shapes can be fed to the
 * SDK and MCP schemas without type suppressions.
 */

export const SECRET_TOKEN = "sup3r-s3cret-bearer-token-value";

/** A JSON array nested `depth` levels deep. */
export function deepPayload(depth: number): string {
  return `${"[".repeat(depth)}1${"]".repeat(depth)}`;
}

/** Prototype pollution payload reaching for Object.prototype. */
export function protoPollution(): Record<string, unknown> {
  return JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
}

/** Constructor.prototype pollution payload. */
export function constructorPollution(): Record<string, unknown> {
  return JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as Record<string, unknown>;
}

/** A CRLF header-injection value. */
export const CRLF_VALUE = "a\r\nX-Injected: 1";

/** Path traversal payloads covering raw, encoded-dot and encoded-slash forms. */
export const TRAVERSAL_PAYLOADS: readonly string[] = [
  "../../admin",
  "..%2f..%2fadmin",
  "a%2e%2e/b",
  "a%2Fb",
  "a%5Cb",
  "a\\b",
];

/** Oversized string payload used to exercise the size guards. */
export function oversizedPayload(bytes: number): string {
  return `{"tags":{"a":"${"x".repeat(bytes)}"}}`;
}
