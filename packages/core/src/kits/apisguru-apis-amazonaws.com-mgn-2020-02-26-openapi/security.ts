/**
 * Hardening helpers shared by the SDK client, the semantic MCP server and the
 * bearer-token layer.
 *
 * Each helper blocks one concrete hostile input class: origin override,
 * header injection, prototype pollution, unbounded payloads and secret
 * leakage into error surfaces.
 */

/** Header names allowed by the RFC 9110 `token` production. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Control characters that would let a value break out of its header line. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Keys that rewrite a prototype when assigned onto a plain object. */
export const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "prototype", "constructor"]);

/** Headers owned by the transport; caller control enables request smuggling. */
const RESTRICTED_HEADERS: ReadonlySet<string> = new Set([
  "host",
  "content-length",
  "transfer-encoding",
  "connection",
  "upgrade",
  "expect",
  "te",
  "trailer",
  "keep-alive",
  "proxy-authorization",
  "proxy-connection",
]);

/** Longest accepted header value. */
export const MAX_HEADER_VALUE_LENGTH = 8_192;
/** Longest accepted path parameter. */
export const MAX_PATH_PARAM_LENGTH = 2_048;
/** Longest accepted query parameter value. */
export const MAX_QUERY_VALUE_LENGTH = 8_192;
/** Deepest accepted JSON input. */
export const MAX_INPUT_DEPTH = 10;
/** Largest accepted JSON node count. */
export const MAX_INPUT_NODES = 5_000;
/** Longest accepted JSON string leaf. */
export const MAX_INPUT_STRING_LENGTH = 65_536;

/** Limits applied while walking untrusted JSON-shaped input. */
export interface WalkLimits {
  maxDepth: number;
  maxNodes: number;
  maxStringLength: number;
}

const DEFAULT_LIMITS: WalkLimits = {
  maxDepth: MAX_INPUT_DEPTH,
  maxNodes: MAX_INPUT_NODES,
  maxStringLength: MAX_INPUT_STRING_LENGTH,
};

/**
 * Normalizes and validates a service base URL.
 *
 * Rejects non-HTTP schemes (so a `file:` or `gopher:` base cannot read local
 * files), embedded credentials (so a URL cannot smuggle an authority past the
 * origin check) and host-less URLs. Returns the normalized origin plus path so
 * every later request is resolved against one trusted origin.
 */
export function assertSafeBaseUrl(baseUrl: string): string {
  const parsed = new URL(baseUrl);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Refusing a base URL with embedded credentials");
  }
  if (parsed.hostname === "") {
    throw new Error("Refusing a base URL without a host");
  }
  return `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`;
}

/**
 * Validates one header pair before it reaches the transport.
 *
 * Header values with CR, LF or other control characters enable response
 * splitting and header injection; restricted names (`Host`, `Content-Length`,
 * ...) let a caller retarget the request or desynchronize the connection.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (DANGEROUS_KEYS.has(name) || !HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 64)}`);
  }
  if (RESTRICTED_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Refusing to set a transport-owned header: ${name}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Refusing header ${name} with control characters`);
  }
  if (value.length > MAX_HEADER_VALUE_LENGTH) {
    throw new Error(`Header ${name} exceeds ${MAX_HEADER_VALUE_LENGTH} characters`);
  }
}

/** Copies a header record, validating every name and value. */
export function sanitizeHeaders(headers: Record<string, string> | undefined): Record<string, string> {
  const safe: Record<string, string> = {};
  for (const [name, raw] of Object.entries(headers ?? {})) {
    const value = String(raw);
    assertSafeHeader(name, value);
    safe[name] = value;
  }
  return safe;
}

/**
 * Validates a value substituted into a `{placeholder}` path segment.
 *
 * Values are still percent-encoded by the caller; this rejects the inputs that
 * survive encoding as a structural attack: control characters, backslashes and
 * over-long identifiers.
 */
export function assertSafePathParam(name: string, value: string): void {
  if (value.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter ${name} exceeds ${MAX_PATH_PARAM_LENGTH} characters`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Path parameter ${name} contains control characters`);
  }
  if (value.includes("\\")) {
    throw new Error(`Path parameter ${name} contains a backslash`);
  }
}

/**
 * Validates one query value and hands it back for direct use.
 *
 * `URLSearchParams` percent-encodes CR/LF, so control characters are neutral
 * there by design; only unbounded values need rejecting.
 */
export function assertSafeQueryValue(name: string, value: string): string {
  if (value.length > MAX_QUERY_VALUE_LENGTH) {
    throw new Error(`Query parameter ${name} exceeds ${MAX_QUERY_VALUE_LENGTH} characters`);
  }
  return value;
}
