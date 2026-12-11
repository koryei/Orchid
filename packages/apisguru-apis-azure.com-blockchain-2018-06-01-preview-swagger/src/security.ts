/**
 * Input-hardening helpers shared by the SDK client.
 *
 * Every value that a caller can influence (path segments, query parameters,
 * header names/values, JSON bodies) is validated here before it can reach the
 * network, so hostile input is refused at the boundary instead of being
 * forwarded to the service.
 */

/** C0 control characters plus DEL: never valid in a URL or a header. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Characters that could escape a single URL path segment. */
const SEGMENT_BREAKERS = /[/\\%?#]/;

/** Property names that would corrupt an object prototype. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Conservative query-parameter name grammar. */
const QUERY_KEY = /^[A-Za-z0-9_.\-[\]]+$/;

/** RFC 7230 token grammar for header names. */
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** Maximum accepted length of a single path parameter. */
export const MAX_PATH_PARAM_LENGTH = 512;

/** Maximum accepted length of a single query parameter value. */
export const MAX_QUERY_VALUE_LENGTH = 2048;

/** Maximum accepted length of a single header value. */
export const MAX_HEADER_VALUE_LENGTH = 8192;

/** Maximum accepted nesting depth of a JSON request body. */
export const MAX_JSON_DEPTH = 16;

/** Remove control characters so untrusted text is safe inside a message. */
function printable(value: string): string {
  return value.replace(CONTROL_CHARS, "?").slice(0, 64);
}

/**
 * Validate and percent-encode one OpenAPI path parameter.
 *
 * Rejects empty values, over-long values, control characters (CRLF header
 * splitting), and every encoding of a path separator or parent-directory hop
 * (`../`, `%2e%2e`, `%2f`, `..%5c`), so a parameter can never traverse out of
 * its segment or repoint the request at another host.
 */
export function assertPathSegment(value: string, name: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  if (SEGMENT_BREAKERS.test(value) || value.includes("..") || value === ".") {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  const encoded = encodeURIComponent(value);
  if (SEGMENT_BREAKERS.test(encoded) || encoded.includes("..")) {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  return encoded;
}

/**
 * Validate an endpoint path that was assembled from already-encoded segments.
 *
 * Rejects control characters, backslashes, and dot-segments (also when they are
 * percent-encoded) so the final URL always stays on the configured origin.
 */
export function assertEndpointPath(path: string): string {
  if (typeof path !== "string" || path.length === 0) {
    throw new Error("Invalid endpoint path");
  }
  if (CONTROL_CHARS.test(path) || path.includes("\\")) {
    throw new Error("Invalid endpoint path");
  }
  for (const candidate of [path, safeDecode(path)]) {
    const segments = candidate.split("/");
    for (const segment of segments) {
      if (segment === "." || segment === "..") {
        throw new Error("Invalid endpoint path: path traversal blocked");
      }
      if (segment.includes("..") || segment.includes("\\")) {
        throw new Error("Invalid endpoint path: path traversal blocked");
      }
    }
  }
  return path;
}

/** Percent-decode without ever throwing on malformed input. */
function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Validate a header name against the RFC 7230 token grammar. */
export function assertHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${printable(name)}`);
  }
  return name;
}

/** Validate a header value: no CRLF (header injection), bounded length. */
export function sanitizeHeaderValue(value: string, name: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid header value for ${name}: control characters are not allowed`);
  }
  if (value.length > MAX_HEADER_VALUE_LENGTH) {
    throw new Error(`Header value too long for ${name}`);
  }
  return value;
}

/**
 * Validate query parameters and return the pairs that must be sent.
 *
 * Prototype-polluting names are refused, control characters are refused, and
 * empty values are dropped exactly like the original transport did.
 */
export function assertQuery(query: Record<string, string | number | boolean | null | undefined>): Array<
  [string, string]
> {
  const pairs: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(query)) {
    if (FORBIDDEN_KEYS.has(key) || !QUERY_KEY.test(key)) {
      throw new Error(`Invalid query parameter name: ${printable(key)}`);
    }
    if (value === undefined || value === null || value === "") {
      continue;
    }
    const text = String(value);
    if (CONTROL_CHARS.test(text)) {
      throw new Error(`Invalid query parameter value: ${key}`);
    }
    if (text.length > MAX_QUERY_VALUE_LENGTH) {
      throw new Error(`Query parameter too long: ${key}`);
    }
    pairs.push([key, text]);
  }
  return pairs;
}

/**
 * Deep-copy a JSON payload while dropping prototype-polluting keys and
 * refusing payloads nested deeper than {@link MAX_JSON_DEPTH}.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON body exceeds maximum nesting depth");
  }
  if (Array.isArray(value)) {
    return value.map((entry: unknown) => sanitizeJson(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const target: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      Object.defineProperty(target, key, {
        value: sanitizeJson(source[key], depth + 1),
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
    return target;
  }
  return value;
}

/**
 * Strip secrets from an error message before it is surfaced or logged.
 *
 * Removes every known secret verbatim plus anything that looks like a bearer
 * credential, so a failing request can never leak the access token.
 */
export function redactSecrets(message: string, secrets: readonly string[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out.replace(/(bearer)\s+[A-Za-z0-9._~+/=-]+/gi, "$1 [REDACTED]");
}
