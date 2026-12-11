/**
 * Hostile-input hardening primitives shared by the SDK client and the MCP server.
 *
 * Everything here is dependency-free and fails closed: unsafe input throws a
 * `GuardError` instead of being silently coerced or forwarded upstream.
 */

/** Thrown when input would escape the request boundary (SSRF, injection, DoS). */
export class GuardError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "GuardError";
    this.code = code;
  }
}

/** Maximum accepted length for a single path/query parameter. */
export const MAX_PARAM_LENGTH = 256;

/** Maximum accepted serialized request body size in characters. */
export const MAX_BODY_LENGTH = 256 * 1024;

/** Maximum accepted JSON nesting depth for request bodies. */
export const MAX_BODY_DEPTH = 12;

/** Maximum number of keys accepted in a single JSON object. */
export const MAX_OBJECT_KEYS = 512;

/** Characters that must never appear unencoded inside a URL path segment. */
const UNSAFE_SEGMENT = /[\\?#%@\u0000-\u001f\u007f]/;

/** Dotted traversal markers, plain or percent-encoded (single or double). */
const TRAVERSAL = /(^|[.\\/])(\.\.)([.\\/]|$)|%2e|%252e/i;

/** Scheme-like prefixes used to smuggle an absolute URL into a path segment. */
const SCHEME_PREFIX = /^[a-z][a-z0-9+.-]*:/i;

/** Prototype-polluting property names rejected on every parsed object. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Validate a single path parameter.
 *
 * Rejects empty values, oversized values, traversal sequences (raw, `%2e`,
 * double-encoded), encoded slashes, backslashes, control characters, CRLF, and
 * scheme-like prefixes (`http:`, `//evil.test`) that would re-target the request.
 * Legitimate values are percent-encoded, so a raw `/` can never create a new
 * path segment downstream.
 */
export function safePathParam(value: string, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new GuardError("MISSING_PARAM", `Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_PARAM_LENGTH) {
    throw new GuardError("PARAM_TOO_LONG", `Path parameter ${label} exceeds ${MAX_PARAM_LENGTH} characters`);
  }
  if (/[\r\n]/.test(value)) {
    throw new GuardError("CRLF_INJECTION", `Invalid CRLF sequence in path parameter ${label}`);
  }
  if (TRAVERSAL.test(value)) {
    throw new GuardError("PATH_TRAVERSAL", `Path traversal sequence rejected in ${label}`);
  }
  if (UNSAFE_SEGMENT.test(value)) {
    throw new GuardError("UNSAFE_SEGMENT", `Unsafe character rejected in path parameter ${label}`);
  }
  if (SCHEME_PREFIX.test(value) || value.startsWith("//")) {
    throw new GuardError("ORIGIN_OVERRIDE", `Absolute URL or origin override rejected in ${label}`);
  }
  return encodeURIComponent(value);
}

/** Validate a header value: no CRLF, no NUL, bounded length. */
export function safeHeaderValue(value: string, label: string): string {
  if (typeof value !== "string") {
    throw new GuardError("INVALID_HEADER", `Header ${label} must be a string`);
  }
  if (value.length > MAX_PARAM_LENGTH * 16) {
    throw new GuardError("HEADER_TOO_LONG", `Header ${label} is too long`);
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new GuardError("CRLF_INJECTION", `Invalid CRLF sequence in header ${label}`);
  }
  return value;
}

/** Validate a header name against the RFC 7230 token grammar. */
export function safeHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new GuardError("INVALID_HEADER_NAME", "Invalid header name");
  }
  return name;
}

/** Validate the configured API origin once, so later requests can only stay on it. */
export function safeBaseUrl(baseUrl: string): string {
  const trimmed = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new GuardError("INVALID_BASE_URL", "Base URL is not a valid absolute URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new GuardError("UNSUPPORTED_PROTOCOL", `Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new GuardError("URL_CREDENTIALS", "Base URL must not embed credentials");
  }
  if (parsed.search !== "" || parsed.hash !== "") {
    throw new GuardError("URL_QUERY_IN_BASE", "Base URL must not contain a query string or fragment");
  }
  return trimmed;
}

/** Validate a query parameter name/value pair before it is appended to the URL. */
export function safeQueryEntry(key: string, value: string): void {
  if (!/^[A-Za-z0-9_.$-]+$/.test(key)) {
    throw new GuardError("INVALID_QUERY_KEY", `Invalid query parameter name: ${key.slice(0, 32)}`);
  }
  if (key.length > MAX_PARAM_LENGTH || value.length > MAX_PARAM_LENGTH * 8) {
    throw new GuardError("QUERY_TOO_LONG", `Query parameter ${key} is too long`);
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new GuardError("CRLF_INJECTION", `Invalid CRLF sequence in query parameter ${key}`);
  }
}

function depthOf(value: unknown, current = 0, seen: Set<object> = new Set()): number {
  if (current > MAX_BODY_DEPTH) {
    return current;
  }
  if (Array.isArray(value)) {
    if (seen.has(value)) {
      throw new GuardError("CYCLIC_BODY", "Request body contains a cycle");
    }
    seen.add(value);
    let deepest = current;
    for (const item of value) {
      deepest = Math.max(deepest, depthOf(item, current + 1, seen));
    }
    seen.delete(value);
    return deepest;
  }
  if (value !== null && typeof value === "object") {
    if (seen.has(value)) {
      throw new GuardError("CYCLIC_BODY", "Request body contains a cycle");
    }
    seen.add(value);
    let deepest = current;
    for (const item of Object.values(value as Record<string, unknown>)) {
      deepest = Math.max(deepest, depthOf(item, current + 1, seen));
    }
    seen.delete(value);
    return deepest;
  }
  return current;
}

function assertSafeKeys(value: unknown, seen: Set<object> = new Set()): void {
  if (Array.isArray(value)) {
    if (seen.has(value)) {
      throw new GuardError("CYCLIC_BODY", "Request body contains a cycle");
    }
    seen.add(value);
    for (const item of value) {
      assertSafeKeys(item, seen);
    }
    seen.delete(value);
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (seen.has(value)) {
    throw new GuardError("CYCLIC_BODY", "Request body contains a cycle");
  }
  seen.add(value);
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > MAX_OBJECT_KEYS) {
    throw new GuardError("OBJECT_TOO_WIDE", `Object exceeds ${MAX_OBJECT_KEYS} keys`);
  }
  for (const [key, item] of entries) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new GuardError("PROTOTYPE_POLLUTION", `Forbidden object key: ${key}`);
    }
    if (/[\u0000-\u001f]/.test(key)) {
      throw new GuardError("CONTROL_CHAR_KEY", "Object key contains control characters");
    }
    assertSafeKeys(item, seen);
  }
  seen.delete(value);
}

/**
 * Serialize a request body after rejecting prototype-polluting keys, cycles,
 * excessive depth, excessive width and oversized payloads.
 */
export function safeJsonBody(body: unknown): string {
  assertSafeKeys(body);
  if (depthOf(body) > MAX_BODY_DEPTH) {
    throw new GuardError("BODY_TOO_DEEP", `Request body exceeds ${MAX_BODY_DEPTH} levels of nesting`);
  }
  let text: string;
  try {
    text = JSON.stringify(body) ?? "";
  } catch {
    throw new GuardError("BODY_NOT_SERIALIZABLE", "Request body is not JSON serializable (cycle?)");
  }
  if (text.length > MAX_BODY_LENGTH) {
    throw new GuardError("BODY_TOO_LARGE", `Request body exceeds ${MAX_BODY_LENGTH} characters`);
  }
  return text;
}

/**
 * Redact bearer tokens, SAS signatures, subscription keys and long opaque
 * secrets from any message that may be surfaced to logs or MCP tool output.
 */
export function redactSecrets(message: string): string {
  return message
    .replace(/\b(Bearer|Basic|Digest|Token)\s+[A-Za-z0-9._~+/=-]{4,}/gi, "$1 [REDACTED]")
    .replace(/\b(access_token|refresh_token|id_token|client_secret|sig|api[-_]?key|key|password)=([^&\s"']+)/gi, "$1=[REDACTED]")
    .replace(/\bsk-[A-Za-z0-9_-]{8,}/g, "[REDACTED]");
}

/** Maximum number of characters of a JSON payload echoed back in an MCP error. */
export const MAX_ERROR_ECHO = 512;

/** Bound and redact an untrusted payload before it is echoed into a tool result. */
export function boundedRedacted(value: string): string {
  const redacted = redactSecrets(value);
  return redacted.length > MAX_ERROR_ECHO ? `${redacted.slice(0, MAX_ERROR_ECHO)}[truncated]` : redacted;
}

/**
 * Serialize an untrusted response body for an error message while stripping
 * anything that looks like a credential.
 */
export function describeUntrustedBody(body: unknown): string {
  let text: string;
  if (typeof body === "string") {
    text = body;
  } else if (body === undefined) {
    text = "";
  } else {
    try {
      text = JSON.stringify(body) ?? "";
    } catch {
      text = "[unserializable body]";
    }
  }
  return boundedRedacted(text);
}

/**
 * Validate an untrusted structured input (MCP tool arguments, JSON payloads)
 * before schema parsing: rejects prototype-polluting keys, control characters in
 * keys, cycles, excessive width and excessive nesting depth.
 */
export function assertSafeInput(value: unknown): void {
  assertSafeKeys(value);
  if (depthOf(value) > MAX_BODY_DEPTH) {
    throw new GuardError("INPUT_TOO_DEEP", `Input exceeds ${MAX_BODY_DEPTH} levels of nesting`);
  }
}

/** True when a string contains traversal, control characters or an origin override. */
export function isUnsafeName(value: string): boolean {
  return (
    TRAVERSAL.test(value) ||
    UNSAFE_SEGMENT.test(value) ||
    /[\r\n]/.test(value) ||
    SCHEME_PREFIX.test(value) ||
    value.startsWith("//")
  );
}
