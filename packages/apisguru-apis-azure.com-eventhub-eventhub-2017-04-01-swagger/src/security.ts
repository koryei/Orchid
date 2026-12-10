/**
 * Hostile-input hardening primitives shared by the SDK client and the MCP server.
 *
 * Every helper fails closed: hostile input throws (or is reported) instead of
 * being silently normalised into a valid-looking request.
 */

/** C0 control characters plus DEL, used to smuggle headers, URLs and log lines. */
export const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]{1,128}$/;

const BEARER_TOKEN = /Bearer\s+[A-Za-z0-9._~+/=-]+/gi;
const SAS_SECRET = /\b(SharedAccessKey|AccountKey|sig)=[^;&\s]+/gi;

const MAX_JSON_DEPTH = 32;
const MAX_JSON_NODES = 10_000;
const MAX_TOOL_DEPTH = 16;
const MAX_TOOL_NODES = 2_048;

/** Reject keys that can pollute `Object.prototype` when payloads are merged. */
export function assertSafeKey(key: string): void {
  if (UNSAFE_KEYS.has(key)) {
    throw new Error(`Unsafe object key rejected: ${key}`);
  }
}

/** Percent-decode without ever throwing on malformed escape sequences. */
export function decodeQuietly(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Validate an HTTP header name against the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject CR/LF or other control characters that enable header injection. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Encode one path parameter, rejecting traversal, encoded slashes and control
 * characters at every decoding depth (`.`, `..`, `%2f`, `%5c`, `%2e%2e`, ...).
 */
export function encodeSegment(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${key}`);
  }
  let probe = value;
  for (let round = 0; round < 3; round += 1) {
    if (probe === "." || probe === ".." || probe.includes("/") || probe.includes("\\")) {
      throw new Error("Path traversal segment rejected");
    }
    const next = decodeQuietly(probe);
    if (next === probe) {
      break;
    }
    probe = next;
  }
  const encoded = encodeURIComponent(value).replace(/%24/gi, "$");
  if (/%2f|%5c|%2e%2e/i.test(encoded)) {
    throw new Error("Path traversal segment rejected");
  }
  return encoded;
}

/**
 * Validate a request path before it is joined onto the trusted origin:
 * no control characters, no backslashes, no query/fragment, no protocol
 * relative (`//host`) form and no dot segments.
 */
export function normalizePath(path: string): string {
  if (path.length === 0) {
    throw new Error("Empty request path");
  }
  if (CONTROL_CHARS.test(path)) {
    throw new Error("Invalid control character in request path");
  }
  if (path.includes("\\")) {
    throw new Error("Invalid backslash in request path");
  }
  if (path.includes("?") || path.includes("#")) {
    throw new Error("Request path must not contain a query or fragment");
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//")) {
    throw new Error("Protocol-relative request path rejected");
  }
  for (const segment of relative.split("/")) {
    const decoded = decodeQuietly(segment);
    if (decoded === "." || decoded === "..") {
      throw new Error("Path traversal segment rejected");
    }
    assertSafeKey(decoded);
  }
  return relative;
}

/**
 * Parse and pin the API origin. Credentials, non-HTTP(S) schemes, embedded
 * queries/fragments and control characters are rejected so a caller cannot
 * turn `baseUrl` into an origin override.
 */
export function parseBaseUrl(baseUrl: string): URL {
  if (CONTROL_CHARS.test(baseUrl)) {
    throw new Error("Invalid control character in base URL");
  }
  const parsed = new URL(baseUrl);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new Error("Base URL must not contain credentials");
  }
  if (parsed.search.length > 0 || parsed.hash.length > 0) {
    throw new Error("Base URL must not contain a query or fragment");
  }
  return parsed;
}

/**
 * Deep-copy a JSON payload while rejecting prototype-polluting keys, exotic
 * prototypes, excessive depth and excessive node counts.
 */
export function assertSafeJson(value: unknown, depth = 0, budget = { nodes: 0 }): unknown {
  budget.nodes += 1;
  if (budget.nodes > MAX_JSON_NODES) {
    throw new Error("Payload too large");
  }
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => assertSafeJson(entry, depth + 1, budget));
  }
  if (value !== null && typeof value === "object") {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      throw new Error("Unsupported payload object type");
    }
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      assertSafeKey(key);
      out[key] = assertSafeJson(entry, depth + 1, budget);
    }
    return out;
  }
  return value;
}

/** Remove bearer tokens, SAS keys and a known secret from any diagnostic text. */
export function redactSecrets(text: string, secret?: string): string {
  let out = text.replace(BEARER_TOKEN, "Bearer [REDACTED]").replace(SAS_SECRET, "$1=[REDACTED]");
  if (secret !== undefined && secret.length >= 8) {
    out = out.split(secret).join("[REDACTED]");
  }
  return out;
}

/**
 * Bounded pre-flight scan for MCP tool input: rejects polluting keys, absurd
 * depth and oversized trees before they ever reach a Zod schema.
 */
export function guardPayload(value: unknown, depth = 0, budget = { nodes: 0 }): string | undefined {
  budget.nodes += 1;
  if (budget.nodes > MAX_TOOL_NODES) {
    return "Payload too large";
  }
  if (depth > MAX_TOOL_DEPTH) {
    return "Payload nesting too deep";
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      const problem = guardPayload(entry, depth + 1, budget);
      if (problem !== undefined) {
        return problem;
      }
    }
    return undefined;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, entry] of Object.entries(value)) {
      if (UNSAFE_KEYS.has(key)) {
        return `Unsafe object key rejected: ${key}`;
      }
      const problem = guardPayload(entry, depth + 1, budget);
      if (problem !== undefined) {
        return problem;
      }
    }
  }
  return undefined;
}
