/**
 * Hostile-input hardening shared by the SDK transport and the MCP surface.
 *
 * Every exported guard either returns a sanitised value or throws. None of the
 * thrown messages echo the offending value, so credentials can never leak into
 * an error message, a log line or a stack trace.
 */

/** Maximum object nesting accepted from untrusted payloads. */
export const MAX_PAYLOAD_DEPTH = 12;
/** Maximum number of values accepted from untrusted payloads. */
export const MAX_PAYLOAD_NODES = 5000;
/** Maximum length of a single string accepted from untrusted payloads. */
export const MAX_STRING_LENGTH = 65_536;
/** Maximum length of a single path parameter. */
export const MAX_PATH_PARAM_LENGTH = 512;

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const SENSITIVE_KEY = /(auth|token|secret|password|passwd|api[_-]?key|apikey|credential|session|signature|cookie)/i;
const SECRET_SCHEME = /\b(Basic|Bearer|Digest|Token)\s+[A-Za-z0-9._~+/=-]+/gi;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const HEADER_VALUE_CONTROL = /[\u0000-\u0008\u000A-\u001F\u007F]/;
const PATH_CONTROL = /[\u0000-\u001F\u007F]/;
const PATH_SEPARATORS = /[/\\%#?]/;

/**
 * Rejects keys that would mutate an object prototype when merged or assigned.
 */
export function assertSafeKey(key: string): string {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Refusing unsafe object key: ${key}`);
  }
  if (key.includes("\u0000")) {
    throw new Error("Refusing object key containing a NUL byte");
  }
  if (key.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error("Refusing object key longer than the supported maximum");
  }
  return key;
}

/**
 * Walks an untrusted payload and rejects prototype-polluting keys, cycles,
 * excessive nesting, oversized strings and absurd node counts.
 */
export function assertSafePayload(value: unknown): void {
  let nodes = 0;
  const seen = new Set<object>();
  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_PAYLOAD_NODES) {
      throw new Error(`Refusing payload with more than ${MAX_PAYLOAD_NODES} values`);
    }
    if (depth > MAX_PAYLOAD_DEPTH) {
      throw new Error(`Refusing payload nested deeper than ${MAX_PAYLOAD_DEPTH} levels`);
    }
    if (typeof node === "string") {
      if (node.length > MAX_STRING_LENGTH) {
        throw new Error(`Refusing payload string longer than ${MAX_STRING_LENGTH} characters`);
      }
      return;
    }
    if (node === null || typeof node !== "object") {
      return;
    }
    if (seen.has(node)) {
      throw new Error("Refusing payload with a cyclic reference");
    }
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) {
        walk(item, depth + 1);
      }
    } else {
      for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
        assertSafeKey(key);
        walk(child, depth + 1);
      }
    }
    seen.delete(node);
  };
  walk(value, 0);
}

/**
 * Removes `Authorization`-style credentials from an arbitrary message.
 */
export function redactSecrets(message: string): string {
  return message.replace(SECRET_SCHEME, (_match: string, scheme: string) => `${scheme} [REDACTED]`);
}

/**
 * Redacts credential-bearing query parameters and header-style secrets from a
 * URL so it can be embedded in an error message safely.
 */
export function redactUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return redactSecrets(raw);
  }
  for (const key of [...url.searchParams.keys()]) {
    if (SENSITIVE_KEY.test(key)) {
      url.searchParams.set(key, "REDACTED");
    }
  }
  if (url.username || url.password) {
    url.username = "REDACTED";
    url.password = "REDACTED";
  }
  return redactSecrets(url.toString());
}

/**
 * Parses and validates an API root: http(s) only, no embedded credentials, no
 * fragment and no query, so the origin cannot be smuggled or overridden.
 */
export function parseBaseUrl(baseUrl: string): URL {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new Error("Base URL is not a valid absolute URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Base URL must not embed credentials");
  }
  if (url.hash.length > 0) {
    throw new Error("Base URL must not contain a fragment");
  }
  if (url.search.length > 0) {
    throw new Error("Base URL must not contain a query string");
  }
  if (url.hostname.length === 0) {
    throw new Error("Base URL must contain a host");
  }
  return url;
}

/** Validates a header name against RFC 7230 `token` before it reaches `Headers`. */
export function assertHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Refusing to send a header with an invalid name");
  }
  return name;
}

/**
 * Rejects CR, LF, NUL and other control characters in a header value
 * (CRLF/response-splitting injection). The value is never echoed.
 */
export function assertHeaderValue(name: string, value: string): string {
  assertHeaderName(name);
  if (HEADER_VALUE_CONTROL.test(value)) {
    throw new Error(`Refusing to send header "${name}" with control characters`);
  }
  return value;
}

/**
 * Encodes one path parameter, refusing traversal sequences, separators and
 * control characters that could escape the configured origin or path.
 */
export function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error("Path parameter exceeds the supported maximum length");
  }
  if (PATH_CONTROL.test(raw)) {
    throw new Error("Path parameter must not contain control characters");
  }
  if (raw.includes("..") || PATH_SEPARATORS.test(raw)) {
    throw new Error("Unsafe path parameter: traversal and separator characters are not allowed");
  }
  return encodeURIComponent(raw);
}
