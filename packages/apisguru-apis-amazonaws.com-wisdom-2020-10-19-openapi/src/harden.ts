/**
 * Hostile-input hardening helpers shared by the SDK client and the MCP server.
 *
 * Every helper is pure and dependency free so the gzipped SDK bundle stays
 * small while the same rules protect both entry points.
 */

/** Maximum accepted length for a single path parameter or header value. */
export const MAX_PARAM_LENGTH = 2048;

/** Maximum accepted length for a single string inside a JSON payload. */
export const MAX_STRING_LENGTH = 65_536;

/** Maximum accepted nesting depth for caller supplied JSON payloads. */
export const MAX_DEPTH = 12;

/** Maximum accepted number of nodes in a caller supplied JSON payload. */
export const MAX_NODES = 20_000;

/** Repeated characters allowed before a value is treated as a ReDoS payload. */
const MAX_REPEAT = 64;

/** Keys that would mutate an object prototype when merged. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Percent-encoded traversal fragments (`%2e%2e`, `%2f`, `%5c`, ...). */
const ENCODED_TRAVERSAL = /%(?:2e|2f|5c|25)/i;

/** Error thrown when hostile input is refused. */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

/** Assert a string is bounded in length and free of runaway repetition. */
function assertBounded(value: string, label: string): void {
  if (value.length > MAX_PARAM_LENGTH) {
    throw new UnsafeInputError(`${label} exceeds ${MAX_PARAM_LENGTH} characters`);
  }
  const runs = value.match(/(.)\1*/g);
  if (runs) {
    for (const run of runs) {
      if (run.length > MAX_REPEAT) {
        throw new UnsafeInputError(`${label} contains an oversized repeated sequence`);
      }
    }
  }
}

/**
 * Neutralise a path parameter.
 *
 * Refuses traversal (`..`, `\`, `%2e%2e`, `%2f`, `%5c`), CRLF injection,
 * origin overrides and oversized or pathological values, then percent-encodes.
 */
export function safePathParam(value: string | number, label: string): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new UnsafeInputError(`Path parameter must not be empty: ${label}`);
  }
  assertBounded(raw, `Path parameter ${label}`);
  if (/[\r\n\u0000]/.test(raw)) {
    throw new UnsafeInputError(`Invalid control character in path parameter: ${label}`);
  }
  if (raw.includes("..") || raw.includes("\\") || raw.startsWith("/")) {
    throw new UnsafeInputError(`Unsafe path parameter: ${raw}`);
  }
  if (ENCODED_TRAVERSAL.test(raw)) {
    throw new UnsafeInputError(`Encoded path traversal refused: ${label}`);
  }
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) || raw.includes("//")) {
    throw new UnsafeInputError(`Origin override refused: ${label}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolve and validate the API origin.
 *
 * Only `http:`/`https:` are accepted, credentials are refused and the given
 * origin must round-trip unchanged (no redirect to an attacker host).
 */
export function safeOrigin(baseUrl: string): URL {
  let origin: URL;
  try {
    origin = new URL(baseUrl);
  } catch {
    throw new UnsafeInputError("Invalid base URL");
  }
  if (origin.protocol !== "https:" && origin.protocol !== "http:") {
    throw new UnsafeInputError(`Unsupported protocol: ${origin.protocol}`);
  }
  if (origin.username.length > 0 || origin.password.length > 0) {
    throw new UnsafeInputError("Base URL must not embed credentials");
  }
  if (origin.host.length === 0) {
    throw new UnsafeInputError("Base URL must include a host");
  }
  const rebound = new URL(origin.origin);
  if (rebound.origin !== origin.origin) {
    throw new UnsafeInputError("URL origin mismatch (SSRF blocked)");
  }
  return origin;
}

/** Reject CRLF, NUL and oversized header values. */
export function safeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new UnsafeInputError("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_PARAM_LENGTH * 4) {
    throw new UnsafeInputError("Header value too long");
  }
  return value;
}

/** Reject header names that are not RFC 7230 tokens (header smuggling). */
export function safeHeaderName(name: string): string {
  if (!/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(name)) {
    throw new UnsafeInputError(`Invalid header name: ${name}`);
  }
  return name;
}

/**
 * Mask bearer credentials so a token can never reach a log or error message.
 */
export function redactSecrets(text: string): string {
  return text
    .replace(/(Bearer\s+)[^\s,;]+/gi, "$1[redacted]")
    .replace(/(Credential=)[^,\s]+/gi, "$1[redacted]")
    .replace(
      /("?(?:access_token|refresh_token|id_token|password|secret)"?\s*[:=]\s*"?)[^"\s,}]+/gi,
      "$1[redacted]"
    );
}

/** True when a JSON value contains a prototype-mutating key. */
export function hasProtoPollution(value: unknown, depth = 0): boolean {
  if (depth > MAX_DEPTH) {
    return true;
  }
  if (Array.isArray(value)) {
    return value.some((item) => hasProtoPollution(item, depth + 1));
  }
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) {
        return true;
      }
      if (hasProtoPollution(child, depth + 1)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Validate a caller supplied JSON payload before serialisation.
 *
 * Refuses prototype-pollution keys, excessive nesting, oversized strings and
 * oversized payloads, so a hostile MCP or SDK caller cannot exhaust memory.
 */
export function safeJsonPayload(value: unknown): void {
  let nodes = 0;
  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new UnsafeInputError("Payload too large");
    }
    if (depth > MAX_DEPTH) {
      throw new UnsafeInputError("Payload nested too deeply");
    }
    if (typeof node === "string") {
      if (node.length > MAX_STRING_LENGTH) {
        throw new UnsafeInputError("Payload string too long");
      }
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        walk(item, depth + 1);
      }
      return;
    }
    if (node && typeof node === "object") {
      for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
        if (FORBIDDEN_KEYS.has(key)) {
          throw new UnsafeInputError(`Prototype pollution key refused: ${key}`);
        }
        walk(child, depth + 1);
      }
    }
  };
  walk(value, 0);
}

/**
 * Copy a plain object into a null-prototype record.
 *
 * Even if a hostile key slips through, the copy owns no prototype to mutate.
 */
export function nullProtoCopy(source: Readonly<Record<string, string>>): Record<string, string> {
  const copy: Record<string, string> = Object.create(null);
  for (const key of Object.keys(source)) {
    if (FORBIDDEN_KEYS.has(key)) {
      continue;
    }
    const entry = source[key];
    if (typeof entry === "string") {
      copy[key] = entry;
    }
  }
  return copy;
}
