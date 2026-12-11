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

interface WalkFrame {
  value: unknown;
  depth: number;
}

/**
 * Walks JSON-shaped input once, enforcing size/depth limits and refusing
 * prototype-polluting keys.
 *
 * The walk is iterative on purpose: a recursive walker would itself be the
 * denial-of-service vector when handed deeply nested input. Throws on the first
 * violation instead of materializing the whole payload.
 */
export function assertBoundedInput(value: unknown, limits: WalkLimits = DEFAULT_LIMITS): void {
  const stack: WalkFrame[] = [{ value, depth: 0 }];
  let nodes = 0;

  while (stack.length > 0) {
    const frame = stack.pop();
    if (frame === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > limits.maxNodes) {
      throw new Error(`Input exceeds ${limits.maxNodes} nodes`);
    }
    if (frame.depth > limits.maxDepth) {
      throw new Error(`Input exceeds nesting depth ${limits.maxDepth}`);
    }
    const current = frame.value;

    if (typeof current === "string") {
      if (current.length > limits.maxStringLength) {
        throw new Error(`Input string exceeds ${limits.maxStringLength} characters`);
      }
      continue;
    }
    if (current === null || typeof current !== "object") {
      continue;
    }
    if (Array.isArray(current)) {
      for (const item of current) {
        stack.push({ value: item, depth: frame.depth + 1 });
      }
      continue;
    }
    for (const [key, entry] of Object.entries(current as Record<string, unknown>)) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error(`Refusing prototype-polluting key: ${key}`);
      }
      stack.push({ value: entry, depth: frame.depth + 1 });
    }
  }
}

/**
 * Scrubs credentials out of text before it becomes an error message or log
 * line: `Bearer`/`Basic` credentials, AWS access key IDs, session tokens and
 * any `token=...` style query parameter.
 */
export function redactSecrets(text: string): string {
  return text
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{4,}/gi, "$1 [REDACTED]")
    .replace(/\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, "[REDACTED_AWS_ACCESS_KEY_ID]")
    .replace(/\b(?:token|access_token|id_token|refresh_token|secret|password|signature|client_secret)=[^&\s"']+/gi, "$1=[REDACTED]")
    .replace(/(X-Amz-Security-Token:\s*)\S+/gi, "$1[REDACTED]")
    .replace(/(X-Amz-Signature=)[0-9a-f]+/gi, "$1[REDACTED]");
}

/**
 * Returns an error whose message is safe to surface to a caller: credentials,
 * signatures and session tokens are replaced by placeholders so a transport
 * failure can never leak what it was carrying.
 */
export function redactError(error: unknown): Error {
  if (error instanceof Error) {
    const message = redactSecrets(error.message);
    if (message === error.message) {
      return error;
    }
    const safe = new Error(message);
    safe.name = error.name;
    return safe;
  }
  return new Error(redactSecrets(String(error)));
}
