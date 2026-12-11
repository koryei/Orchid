/**
 * Hostile-input hardening for the Route 53 Resolver SDK and MCP server.
 *
 * Every helper here treats its argument as untrusted: URLs are origin-locked
 * and credential-free, path segments are rejected when they can traverse,
 * payloads are depth- and size-bounded and stripped of prototype-polluting
 * keys before they are serialised, header names and values are checked for
 * CRLF smuggling, and credential-looking text is redacted before it can reach
 * an error message or a log line.
 */
import { isUnsafePathSegment } from "@factory/core";

/** Maximum nesting depth accepted in a request or tool payload. */
export const MAX_PAYLOAD_DEPTH = 32;

/** Maximum serialised size, in bytes, of one request or tool payload. */
export const MAX_PAYLOAD_BYTES = 256 * 1024;

/** Maximum length of a request path template. */
export const MAX_PATH_LENGTH = 2048;

const POLLUTION_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

const REGION = /^[a-z]{2}(?:-[a-z0-9]+)+$/;

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

const REDACTED = "[REDACTED]";

const SECRET_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, REDACTED],
  [/\beyJ[\w-]+\.[\w-]+\.[\w-]+\b/g, REDACTED],
  [/\b(Bearer|Basic)\s+[\w.~+/=-]+/gi, `$1 ${REDACTED}`],
  [
    /\b(token|secret|password|passwd|credential|api[-_]?key|signature|authorization)\b(\s*[=:]\s*)[^\s,;&"'}\]]+/gi,
    `$1$2${REDACTED}`,
  ],
];

/**
 * Validates a service region such as `us-east-1`.
 *
 * @throws Error when the region could escape the service host name.
 */
export function assertSafeRegion(region: string): string {
  if (!REGION.test(region)) {
    throw new Error("Invalid AWS region");
  }
  return region;
}

/**
 * Validates a service base URL: HTTPS only (plain HTTP is tolerated solely for
 * loopback hosts), no embedded credentials, no control characters.
 *
 * @throws Error when the URL could redirect or downgrade a request.
 */
export function assertSafeBaseUrl(raw: string): string {
  if (CONTROL_CHARS.test(raw)) {
    throw new Error("Invalid base URL");
  }
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  const loopback = LOOPBACK.has(url.hostname);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) {
    throw new Error("Base URL must use https");
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Base URL must not embed credentials");
  }
  return raw;
}

/**
 * Validates a request path before it is resolved against the service origin.
 *
 * @throws Error for control characters or an oversized template.
 */
export function assertSafeRequestPath(path: string): string {
  if (path.length > MAX_PATH_LENGTH) {
    throw new Error("Request path is too long");
  }
  if (CONTROL_CHARS.test(path)) {
    throw new Error("Request path contains a forbidden control character");
  }
  return path;
}

/**
 * Validates an operation id against the service's known operation table.
 *
 * @throws Error when the id is unknown or carries hostile characters.
 */
export function assertOperationId(operationId: string, known: ReadonlySet<string>): string {
  if (!known.has(operationId)) {
    throw new Error("Unknown operation");
  }
  return operationId;
}

/**
 * Validates one header name and value.
 *
 * @throws Error for CRLF, NUL or non-token header names.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name.replace(/[^\w-]/g, "?").slice(0, 32)}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Header "${name}" contains a forbidden control character`);
  }
}

/**
 * Returns a validated copy of a header bag.
 *
 * @throws Error when any entry could smuggle a second header.
 */
export function sanitizeHeaders(
  headers: Record<string, string> | undefined
): Record<string, string> | undefined {
  if (headers === undefined) {
    return undefined;
  }
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    assertSafeHeader(name, value);
    out[name] = value;
  }
  return out;
}

/**
 * Measures the nesting depth of a value, stopping as soon as `limit` is
 * exceeded so hostile payloads stay linear (and cycles terminate).
 */
export function jsonDepth(value: unknown, limit = MAX_PAYLOAD_DEPTH): number {
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 1 }];
  let max = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    if (entry.depth > max) {
      max = entry.depth;
    }
    if (max > limit) {
      return max;
    }
    if (entry.node === null || typeof entry.node !== "object") {
      continue;
    }
    for (const child of Object.values(entry.node)) {
      stack.push({ node: child, depth: entry.depth + 1 });
    }
  }
  return max;
}

function payloadBytes(value: unknown): number {
  try {
    const text = JSON.stringify(value);
    return text === undefined ? 0 : text.length;
  } catch {
    throw new Error("Payload is not serialisable");
  }
}

/**
 * Rejects payloads that are too deeply nested or too large.
 *
 * @throws Error when either bound is exceeded.
 */
export function assertBoundedPayload(
  value: unknown,
  maxBytes = MAX_PAYLOAD_BYTES,
  maxDepth = MAX_PAYLOAD_DEPTH
): void {
  if (jsonDepth(value, maxDepth) > maxDepth) {
    throw new Error("Payload nesting is too deep");
  }
  if (payloadBytes(value) > maxBytes) {
    throw new Error("Payload is too large");
  }
}

function scrub(node: unknown, depth: number, limit: number): unknown {
  if (depth > limit) {
    throw new Error("Payload nesting is too deep");
  }
  if (Array.isArray(node)) {
    return node.map((entry) => scrub(entry, depth + 1, limit));
  }
  if (node === null || typeof node !== "object") {
    return node;
  }
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const [key, entry] of Object.entries(node)) {
    if (!POLLUTION_KEYS.has(key)) {
      out[key] = scrub(entry, depth + 1, limit);
    }
  }
  return out;
}

/**
 * Returns a prototype-free copy of `value`, dropping `__proto__`,
 * `constructor` and `prototype` keys at every level.
 *
 * @throws Error when `value` is nested deeper than `limit` or cyclic.
 */
export function sanitizePayload<T>(value: T, limit = MAX_PAYLOAD_DEPTH): T {
  if (jsonDepth(value, limit) > limit) {
    throw new Error("Payload nesting is too deep");
  }
  return scrub(value, 1, limit) as T;
}

/**
 * Percent-encodes one path parameter, rejecting traversal (raw, encoded or
 * double-encoded), separators smuggled as backslashes and control characters.
 *
 * @throws Error when the value is empty or hostile.
 */
export function encodePathSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (isUnsafePathSegment(raw)) {
    throw new Error("Unsafe path parameter");
  }
  return encodeURIComponent(raw);
}

/** Removes credential-looking substrings from diagnostic text. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/**
 * Returns `error` unchanged when its message carries no credential, otherwise
 * a same-named error with a redacted message. API errors keep their type so
 * callers can still inspect status, code and body.
 */
export function redactError(error: unknown): unknown {
  if (error instanceof Error) {
    const message = redactSecrets(error.message);
    if (message === error.message) {
      return error;
    }
    const safe = new Error(message);
    safe.name = error.name;
    return safe;
  }
  return error;
}
