/**
 * Hardened input validation shared by the SDK client and the MCP server.
 *
 * Every helper here is defensive: it either throws on hostile input or returns
 * a value that is safe to place in a URL, header, or JSON payload.
 */

/** Keys that can mutate an object's prototype when merged into another object. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Structural limits applied to untrusted JSON payloads. */
export interface JsonLimits {
  readonly maxDepth: number;
  readonly maxNodes: number;
  readonly maxStringLength: number;
}

/** Limits for SDK request bodies and query objects. */
export const DEFAULT_JSON_LIMITS: JsonLimits = {
  maxDepth: 32,
  maxNodes: 20_000,
  maxStringLength: 65_536,
};

/** Tighter limits for MCP tool arguments. */
export const MCP_JSON_LIMITS: JsonLimits = {
  maxDepth: 24,
  maxNodes: 5_000,
  maxStringLength: 8_192,
};

const CRLF = /[\r\n]/;
const CONTROL_CHARS = /[\u0000-\u0008\u000a-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const MAX_PATH_PARAM_LENGTH = 2048;
const MIN_SECRET_LENGTH = 4;

/**
 * Validate a header value so it cannot inject extra header lines.
 */
export function assertSafeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/**
 * Validate a header name (token characters only).
 */
export function assertSafeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function isUnsafeSegment(segment: string): boolean {
  let current = segment;
  for (let round = 0; round < 3; round += 1) {
    if (current === "." || current === "..") return true;
    if (/[\\/\u0000]/.test(current)) return true;
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return true;
    }
    if (next === current) return false;
    current = next;
  }
  return current === "." || current === ".." || /[\\/\u0000]/.test(current);
}

function encodePathSegment(segment: string): string {
  if (segment.length === 0) {
    throw new Error("Empty path segment");
  }
  if (isUnsafeSegment(segment)) {
    throw new Error(`Unsafe path segment: ${segment}`);
  }
  return encodeURIComponent(segment);
}

/**
 * Encode a Google-style resource name used as a single path parameter.
 *
 * Slashes stay as path separators. Dot segments (including `%2e%2e` and
 * double-encoded variants), encoded slashes, backslashes and NUL bytes are
 * rejected so a caller cannot escape the templated prefix.
 */
export function encodePathValue(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error("Path parameter exceeds maximum length");
  }
  if (CRLF.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  return raw.split("/").map(encodePathSegment).join("/");
}

/** A validated API origin. */
export interface BaseUrl {
  readonly href: string;
  readonly origin: string;
}

/**
 * Validate an API origin: http(s) only, no credentials, no query, no fragment
 * and no path prefix. This blocks origin-override tricks such as
 * `https://apphub.googleapis.com@evil.example`.
 */
export function parseBaseUrl(baseUrl: string): BaseUrl {
  const href = baseUrl.replace(/\/+$/, "");
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Base URL must not contain credentials");
  }
  if (url.search.length > 0 || url.hash.length > 0) {
    throw new Error("Base URL must not contain a query or fragment");
  }
  if (url.pathname.length > 0 && url.pathname !== "/") {
    throw new Error("Base URL must not contain a path");
  }
  return { href, origin: url.origin };
}

/**
 * Walk an untrusted JSON value and refuse prototype-polluting keys, excessive
 * depth, excessive node counts, and oversized strings.
 */
export function assertSafeJson(value: unknown, limits: JsonLimits = DEFAULT_JSON_LIMITS): void {
  let nodes = 0;
  const visit = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > limits.maxNodes) {
      throw new Error("JSON payload exceeds maximum node count");
    }
    if (depth > limits.maxDepth) {
      throw new Error("JSON payload exceeds maximum depth");
    }
    if (typeof node === "string") {
      if (node.length > limits.maxStringLength) {
        throw new Error("JSON payload contains an oversized string");
      }
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) visit(item, depth + 1);
      return;
    }
    if (node && typeof node === "object") {
      const record = node as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (FORBIDDEN_KEYS.has(key)) {
          throw new Error(`Forbidden JSON key: ${key}`);
        }
        visit(record[key], depth + 1);
      }
    }
  };
  visit(value, 0);
}

/** Refuse prototype-polluting query keys and CRLF in query values. */
export function assertSafeQuery(query: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(query)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Forbidden query parameter: ${key}`);
    }
    if (typeof value === "string" && CRLF.test(value)) {
      throw new Error("Invalid CRLF sequence in query parameter");
    }
  }
}

/** Replace every occurrence of a secret in a message with a placeholder. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let redacted = message;
  for (const secret of secrets) {
    if (!secret || secret.length < MIN_SECRET_LENGTH) continue;
    redacted = redacted.split(secret).join("[REDACTED]");
  }
  return redacted;
}

/**
 * Redact secrets from an error's message while preserving its class and name
 * (so an `AbortError` stays an `AbortError`).
 */
export function redactError(error: unknown, secrets: readonly (string | undefined)[]): unknown {
  if (!(error instanceof Error)) return error;
  const message = redactSecrets(error.message, secrets);
  if (message === error.message) return error;
  try {
    error.message = message;
    return error;
  } catch {
    const replacement = new Error(message);
    replacement.name = error.name;
    return replacement;
  }
}
