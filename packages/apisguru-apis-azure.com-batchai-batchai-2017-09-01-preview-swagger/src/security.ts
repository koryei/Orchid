/**
 * Hostile-input hardening for the Batch AI SDK and MCP server: SSRF origin
 * pinning, encoded path-traversal neutralisation, prototype-pollution safe
 * cloning, CRLF header rejection, bounded/deep payload validation, and
 * token redaction in error surfaces.
 */

/** Error raised when a caller-supplied value is hostile or unsafe. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

/** Longest accepted string value (path parameter, header or query value). */
export const MAX_VALUE_LENGTH = 2048;

/** Longest accepted serialized JSON request body. */
export const MAX_BODY_LENGTH = 65536;

/** Deepest accepted JSON nesting. */
export const MAX_DEPTH = 16;

/** Highest accepted number of keys/elements in one JSON container. */
export const MAX_WIDTH = 512;

/** Total number of JSON values accepted in one payload. */
export const MAX_NODES = 4096;

/** Reject absurdly long strings before they reach a URL, header or log. */
export function assertBoundedString(value: string, label: string): string {
  if (value.length > MAX_VALUE_LENGTH) {
    throw new SecurityError(`Oversized ${label}: ${value.length} characters exceeds ${MAX_VALUE_LENGTH}`);
  }
  return value;
}

/** True when the URL is absolute and uses http(s). */
export function assertHttpUrl(value: string): URL {
  assertBoundedString(value, "URL");
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new SecurityError("Invalid URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new SecurityError(`Unsupported protocol: ${parsed.protocol}`);
  }
  return parsed;
}

/** Pin a base URL to an expected origin, defeating origin/authority overrides. */
export function assertOriginPinned(baseUrl: string, expectedOrigin: string): URL {
  const parsed = assertHttpUrl(baseUrl);
  if (parsed.origin !== new URL(expectedOrigin).origin) {
    throw new SecurityError(`Base URL origin ${parsed.origin} is not pinned origin ${expectedOrigin} (SSRF blocked)`);
  }
  return parsed;
}

const ENCODED_SEPARATOR = /%(?:2e|2f|5c|00|0a|0d)/i;
const TRAVERSAL = /\.\.|\/|\\/;

/**
 * Normalise a path parameter: reject traversal in every encoding (raw,
 * `%2e%2e`, `%2f`, `%5c`, NUL, CR/LF), then percent-encode the accepted value.
 */
export function assertSafePathParam(value: string | number | boolean, label = "path parameter"): string {
  const raw = assertBoundedString(String(value), label);
  if (TRAVERSAL.test(raw) || ENCODED_SEPARATOR.test(raw)) {
    throw new SecurityError(`Unsafe ${label}: traversal or separator characters are not allowed`);
  }
  return encodeURIComponent(raw);
}

/** Reject CR/LF (raw or percent-encoded) in any header value. */
export function assertSafeHeaderValue(value: string, label = "header value"): string {
  assertBoundedString(value, label);
  if (/[\r\n\0]/.test(value) || /%(?:0a|0d|00)/i.test(value)) {
    throw new SecurityError("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Header names accepted from callers (RFC 7230 token characters only). */
export function assertSafeHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]{1,64}$/.test(name)) {
    throw new SecurityError("Invalid header name");
  }
  return name;
}

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** True for JSON values that cannot hold children. */
function isPlainJsonLeaf(value: unknown): boolean {
  return (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean" ||
    (typeof value === "number" && Number.isFinite(value))
  );
}

/**
 * Validate shape and size of a JSON payload: bounded strings, finite numbers,
 * bounded depth, width and node count.
 */
function assertJsonShape(value: unknown, depth: number, budget: { nodes: number }): void {
  budget.nodes += 1;
  if (budget.nodes > MAX_NODES) {
    throw new SecurityError(`Payload too large: more than ${MAX_NODES} values`);
  }
  if (depth > MAX_DEPTH) {
    throw new SecurityError(`Payload nested too deeply: more than ${MAX_DEPTH} levels`);
  }
  if (isPlainJsonLeaf(value)) {
    if (typeof value === "string") {
      assertBoundedString(value, "payload string");
    }
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_WIDTH) {
      throw new SecurityError(`Payload too wide: array of ${value.length} items exceeds ${MAX_WIDTH}`);
    }
    for (const item of value) {
      assertJsonShape(item, depth + 1, budget);
    }
    return;
  }
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length > MAX_WIDTH) {
      throw new SecurityError(`Payload too wide: object of ${entries.length} keys exceeds ${MAX_WIDTH}`);
    }
    for (const [key, entry] of entries) {
      assertBoundedString(key, "payload key");
      assertJsonShape(entry, depth + 1, budget);
    }
    return;
  }
  throw new SecurityError(`Unsupported payload value of type ${typeof value}`);
}

/** Validate a JSON payload and return it unchanged. */
export function assertSafePayload<T>(value: T): T {
  assertJsonShape(value, 0, { nodes: 0 });
  return value;
}

/**
 * Clone a JSON payload into fresh objects with prototype-less dictionaries,
 * dropping `__proto__`, `constructor` and `prototype` keys so attacker input
 * can never reach `Object.prototype`.
 */
export function safeJsonClone<T>(value: T): T {
  assertSafePayload(value);
  const clone = (input: unknown): unknown => {
    if (Array.isArray(input)) {
      return input.map(clone);
    }
    if (input !== null && typeof input === "object") {
      const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
      for (const [key, entry] of Object.entries(input as Record<string, unknown>)) {
        if (FORBIDDEN_KEYS.has(key)) {
          continue;
        }
        out[key] = clone(entry);
      }
      return out;
    }
    return input;
  };
  return clone(value) as T;
}

/** Serialise a validated payload for the wire. */
export function safeJsonStringify(value: unknown): string {
  const text = JSON.stringify(safeJsonClone(value));
  if (text.length > MAX_BODY_LENGTH) {
    throw new SecurityError(`Payload too large: ${text.length} bytes exceeds ${MAX_BODY_LENGTH}`);
  }
  return text;
}

/** Path/query keys must never be prototype-mutating names. */
export function assertSafeKey(key: string): string {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new SecurityError(`Unsafe parameter name: ${key}`);
  }
  return key;
}

const SECRET_PATTERNS: readonly RegExp[] = [
  /Bearer\s+[A-Za-z0-9._~+/=-]+/gi,
  /\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}/g,
  /\b(?:access_token|refresh_token|id_token|client_secret|password|authorization)["']?\s*[:=]\s*["']?[^\s"',}&]+/gi,
];

/** Remove credentials from text before it is logged or returned to a caller. */
export function redactSecrets(text: string, secrets: readonly (string | undefined)[] = []): string {
  let out = text;
  for (const secret of secrets) {
    if (typeof secret === "string" && secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, "[REDACTED]");
  }
  return out;
}
