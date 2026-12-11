/**
 * Hardening primitives shared by the SDK client, the body encoder and the MCP
 * server: header/CRLF sanitising, path-parameter sanitising, JSON neutralising,
 * bounded parsing and secret redaction.
 */

/** Maximum accepted length of a path parameter. */
export const MAX_PATH_PARAM_LENGTH = 1024;
/** Maximum accepted length of a header value. */
export const MAX_HEADER_VALUE_LENGTH = 8192;
/** Maximum accepted nesting depth of a JSON payload. */
export const MAX_DEPTH = 32;
/** Maximum number of nodes accepted in a JSON payload. */
export const MAX_NODES = 50_000;
/** Maximum accepted length of a raw JSON text payload. */
export const MAX_JSON_LENGTH = 2 * 1024 * 1024;
/** Maximum accepted query-string entries. */
export const MAX_QUERY_ENTRIES = 1000;

/** Keys that would let a payload reach an object prototype. */
const POLLUTING_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Path segments that would escape the endpoint prefix. */
const DANGEROUS_SEGMENTS: ReadonlySet<string> = new Set([".", ".."]);

const TRAVERSAL_PATTERN = /\.\.|%2e|%2E|%2f|%2F|%5c|%5C|\\|\/\/|\0/;
const ENCODED_SEPARATOR_PATTERN = /%(?:2f|2F|5c|5C)/;
const CRLF_PATTERN = /[\r\n\u0000\u2028\u2029]/;

/**
 * Throw if `value` can break out of a single HTTP header line.
 * Returns the untouched value when it is safe.
 */
export function sanitizeHeaderValue(value: string): string {
  if (CRLF_PATTERN.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_HEADER_VALUE_LENGTH) {
    throw new Error("Header value too long");
  }
  return value;
}

/** Throw unless `name` is a plausible RFC 7230 field name (no smuggling via names). */
export function sanitizeHeaderName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  if (/^(?:host|content-length|transfer-encoding|connection)$/i.test(name)) {
    throw new Error(`Header "${name}" is controlled by the HTTP client`);
  }
  return name;
}

/**
 * Validate and percent-encode one path parameter.
 *
 * Rejects traversal (`..`, `%2e%2e`), encoded or literal separators
 * (`%2f`, `%5c`, `//`), NUL bytes, CRLF and oversized values.
 */
export function sanitizePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error("Path parameter too long");
  }
  if (CRLF_PATTERN.test(raw)) {
    throw new Error("Unsafe path parameter: control characters");
  }
  const decoded = safelyDecode(raw);
  if (
    TRAVERSAL_PATTERN.test(raw) ||
    TRAVERSAL_PATTERN.test(decoded) ||
    ENCODED_SEPARATOR_PATTERN.test(raw)
  ) {
    throw new Error("Unsafe path parameter: traversal or separator injection");
  }
  const segments = decoded.split("/");
  for (const segment of segments) {
    if (DANGEROUS_SEGMENTS.has(segment.trim())) {
      throw new Error("Unsafe path parameter: traversal segment");
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

function safelyDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** True when `value` is a plain data object (not an Array, Map, Date, ...). */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Deep-copy JSON-ish data onto prototype-less containers, dropping
 * `__proto__`, `constructor` and `prototype` keys, and enforcing a maximum
 * depth and node budget (denial-of-service guard).
 */
export function neutralizeJson(value: unknown): unknown {
  let nodes = 0;
  const walk = (input: unknown, depth: number): unknown => {
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new Error("Payload exceeds the maximum node budget");
    }
    if (depth > MAX_DEPTH) {
      throw new Error("Payload nesting too deep");
    }
    if (Array.isArray(input)) {
      return input.map((item) => walk(item, depth + 1));
    }
    if (isPlainObject(input)) {
      const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
      for (const key of Object.keys(input)) {
        if (POLLUTING_KEYS.has(key)) {
          continue;
        }
        out[key] = walk(input[key], depth + 1);
      }
      return out;
    }
    if (typeof input === "function" || typeof input === "symbol" || typeof input === "bigint") {
      throw new Error("Unsupported payload value");
    }
    return input;
  };
  return walk(value, 0);
}

/** Remove every `__proto__`/`constructor`/`prototype` key at any depth, in place. */
export function stripPollutingKeys<T>(value: T): T {
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) {
      for (const item of node) visit(item);
      return;
    }
    if (isPlainObject(node)) {
      for (const key of Object.keys(node)) {
        if (POLLUTING_KEYS.has(key)) {
          delete node[key];
          continue;
        }
        visit(node[key]);
      }
    }
  };
  visit(value);
  return value;
}

/**
 * Parse untrusted JSON text with size, depth and prototype-pollution guards.
 */
export function parseJsonSafely(text: string): unknown {
  if (text.length > MAX_JSON_LENGTH) {
    throw new Error("Payload too large");
  }
  const parsed: unknown = JSON.parse(text);
  return neutralizeJson(parsed);
}

/** Serialise a payload after neutralising it. */
export function stringifySafely(value: unknown): string {
  return JSON.stringify(neutralizeJson(value));
}

/** Redact bearer tokens, API keys and Authorization header values from a message. */
export function redactSecrets(message: string): string {
  return message
    .replace(/(Bearer\s+)[^\s"',;]+/gi, "$1[redacted]")
    .replace(/((?:authorization|x-goog-api-key|api[_-]?key|access[_-]?token|refresh[_-]?token)\s*[:=]\s*)[^\s"',;]+/gi, "$1[redacted]")
    .replace(/\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\b/g, "[redacted]")
    .replace(/\bya29\.[A-Za-z0-9_-]{10,}\b/g, "[redacted]");
}
