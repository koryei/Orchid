/**
 * Shared defensive guards for the Twilio Serverless SDK and MCP server.
 *
 * Every helper is pure and dependency-free so it can be reused by the
 * zero-dependency client, the semantic MCP server and the red-team suite.
 */

/** Response bodies larger than this are rejected to bound memory usage. */
export const MAX_RESPONSE_BYTES = 8 * 1024 * 1024;

/** Maximum accepted MCP input nesting depth. */
export const MAX_INPUT_DEPTH = 8;

/** Maximum accepted MCP input string length. */
export const MAX_INPUT_STRING = 65_536;

/** Maximum accepted MCP input array length. */
export const MAX_INPUT_ARRAY = 1_000;

const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

const AUTH_PATTERN = /\b(Basic|Bearer)\s+[A-Za-z0-9+/=._~-]+/gi;

/** True for keys that could mutate an object prototype when assigned. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

/** Copy safe entries of a record into a prototype-free container. */
export function safeRecord<T>(source: Record<string, T>): Record<string, T> {
  const out = Object.create(null) as Record<string, T>;
  for (const [key, value] of Object.entries(source)) {
    if (!DANGEROUS_KEYS.has(key)) {
      out[key] = value;
    }
  }
  return out;
}

/** Validate an HTTP header name against the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid HTTP header name");
  }
  return name;
}

/** Reject CRLF, NUL and other control characters inside a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in HTTP header value");
  }
  return value;
}

/** Reject control characters inside an authentication credential. */
export function sanitizeCredential(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in credential");
  }
  return value;
}

/** Validate one path parameter so it cannot escape its URL segment. */
export function assertSafePathSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
    throw new Error(`Path traversal blocked in path parameter: ${name}`);
  }
  return value;
}

/** Reject dot segments that a URL parser would normalize away. */
export function assertNoTraversal(path: string): string {
  for (const segment of path.split("/")) {
    if (segment === "." || segment === "..") {
      throw new Error("Path traversal blocked");
    }
  }
  return path;
}

/** Reject credentials, non-HTTP schemes and malformed API roots. */
export function assertSafeBaseUrl(base: string): URL {
  const url = new URL(base);
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Credentials in base URL are not allowed");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

/** Pin a resolved URL to the configured origin (SSRF defence). */
export function assertSameOrigin(url: URL, origin: string): URL {
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.origin !== origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url;
}

/** Replace every known secret occurrence inside a message. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (typeof secret === "string" && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}

/** Replace authorization header payloads that leaked into a message. */
export function redactAuthPatterns(message: string): string {
  return message.replace(AUTH_PATTERN, "$1 [redacted]");
}

/** Reject prototype-polluting keys, runaway nesting and oversized payloads. */
export function assertSafeMcpInput(value: unknown, depth = 0): void {
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error("Input nesting too deep");
  }
  if (typeof value === "string") {
    if (value.length > MAX_INPUT_STRING) {
      throw new Error("Input string too large");
    }
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_INPUT_ARRAY) {
      throw new Error("Input array too large");
    }
    for (const entry of value) {
      assertSafeMcpInput(entry, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, entry] of Object.entries(value)) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error(`Unsafe key rejected: ${key}`);
      }
      assertSafeMcpInput(entry, depth + 1);
    }
  }
}
