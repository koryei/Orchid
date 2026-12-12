/**
 * Hostile-input hardening shared by the SDK client and the MCP server.
 *
 * Every helper here is pure and zero-dependency so the bundle stays small:
 * SSRF origin pinning, path-traversal refusal, prototype-pollution safe
 * copying, CRLF/header validation, payload depth/size limits and token
 * redaction in error messages.
 */

/** Maximum JSON nesting depth accepted for request bodies and MCP inputs. */
export const MAX_INPUT_DEPTH = 32;

/** Maximum serialized JSON payload length accepted (1 MiB). */
export const MAX_INPUT_LENGTH = 1_048_576;

/** Marker substituted for secrets in messages that leave the library. */
export const REDACTED = "[redacted]";

const DANGEROUS_KEYS = new Set(["__proto__", "prototype", "constructor"]);
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const TRAVERSAL = /(?:^|[^A-Za-z0-9_.-])(?:\.\.|%2e%2e|%252e%252e)(?:[^A-Za-z0-9_.-]|$)/i;

/** Reject header values containing CR, LF, NUL or other control characters. */
export function headerValue(value: string): string {
  if (/[\r\n\0]/.test(value) || /[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject header names that are not RFC 7230 tokens (blocks smuggling). */
export function headerName(name: string): string {
  if (!HEADER_NAME.test(name)) throw new Error("Invalid header name");
  return name;
}

/**
 * Refuse path segments that attempt traversal or inject separators.
 *
 * `expandPath` percent-encodes values first, so this runs on the raw value and
 * on the decoded form to catch both `../` and `%2e%2e/` spellings.
 */
export function safePathValue(name: string, value: string | number): string {
  const raw = String(value);
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    throw new Error(`Invalid path parameter encoding: ${name}`);
  }
  if (TRAVERSAL.test(raw) || TRAVERSAL.test(decoded) || /[\\/]/.test(decoded)) {
    throw new Error(`Path traversal blocked in parameter: ${name}`);
  }
  if (/[\r\n\0]/.test(decoded)) throw new Error(`Invalid control character in parameter: ${name}`);
  return raw;
}

/**
 * Copy a plain object rejecting prototype-polluting keys.
 *
 * Reads only own properties and writes into a null-prototype target so
 * `__proto__` can never reach `Object.prototype`.
 */
export function safeRecord(input: unknown, label: string): Record<string, unknown> {
  if (input === undefined || input === null) return {};
  if (typeof input !== "object" || Array.isArray(input)) {
    throw new Error(`${label} must be a plain object`);
  }
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const key of Object.keys(input as Record<string, unknown>)) {
    if (DANGEROUS_KEYS.has(key)) throw new Error(`Prototype pollution blocked in ${label}: ${key}`);
    out[key] = (input as Record<string, unknown>)[key];
  }
  return out;
}

/** Depth and size guard for arbitrary JSON-ish values (ReDoS / DoS). */
export function assertBounded(value: unknown, depth = 0): void {
  if (depth > MAX_INPUT_DEPTH) throw new Error("Input nesting too deep");
  if (typeof value === "string") {
    if (value.length > MAX_INPUT_LENGTH) throw new Error("Input string too long");
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > 10_000) throw new Error("Input array too long");
    for (const item of value) assertBounded(item, depth + 1);
    return;
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length > 10_000) throw new Error("Input object too large");
    for (const [key, item] of entries) {
      if (DANGEROUS_KEYS.has(key)) throw new Error(`Prototype pollution blocked: ${key}`);
      assertBounded(item, depth + 1);
    }
  }
}

/** Serialize a body after validating it; throws before any byte is sent. */
export function safeBody(body: unknown): string {
  assertBounded(body);
  const text = JSON.stringify(body);
  if (text.length > MAX_INPUT_LENGTH) throw new Error("Request body too large");
  return text;
}

/** Remove any bearer token / secret literal from a message. */
export function redact(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message.replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, `Bearer ${REDACTED}`);
  out = out.replace(/\b(?:token|secret|password|api[_-]?key)\s*[=:]\s*\S+/gi, REDACTED);
  for (const secret of secrets) {
    if (secret && secret.length >= 4) out = out.split(secret).join(REDACTED);
  }
  return out;
}

/** Pin a URL to the exact origin of the configured base URL (SSRF guard). */
export function assertSameOrigin(url: URL, base: string): URL {
  let expected: URL;
  try {
    expected = new URL(base);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (expected.protocol !== "https:" && expected.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${expected.protocol}`);
  }
  if (url.origin !== expected.origin) throw new Error("URL origin mismatch (SSRF blocked)");
  if (url.username || url.password) throw new Error("URL credentials are not allowed (SSRF blocked)");
  if (url.hostname === "0.0.0.0" || url.hostname === "[::]") throw new Error("URL host blocked (SSRF)");
  return url;
}
