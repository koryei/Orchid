/**
 * Transport primitives of the Adyen Configuration API SDK.
 *
 * Everything here is pure Web Standards: no npm runtime dependency is involved.
 * The module also owns the hostile-input hardening shared by the SDK client and
 * the MCP server: path-parameter traversal checks, query-key allow-listing,
 * header injection checks and a bounded JSON sanitizer that removes prototype
 * pollution keys.
 */
import type { QueryParams } from "./models";

/** Base URL of the documented test environment. */
export const DEFAULT_BASE_URL = "https://balanceplatform-api-test.adyen.com/bcl/v1";

/** Statuses that are worth retrying. */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

const BASE_RETRY_DELAY_MS = 50;
/** Upper bound of a single backoff sleep, in milliseconds. */
export const MAX_RETRY_DELAY_MS = 2000;

/** Maximum accepted length of a single path or identifier parameter. */
export const MAX_PARAM_LENGTH = 256;

/** Maximum nesting depth accepted in a request or response payload. */
export const MAX_JSON_DEPTH = 32;

/** Maximum number of values accepted in a single payload. */
export const MAX_JSON_NODES = 100_000;

/** Object keys that would let an attacker reach the prototype chain. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/**
 * Decodes a value up to three times so that double- and triple-encoded
 * traversal payloads (`%252e%252e`) are still recognized as hostile.
 */
export function decodeRepeatedly(value: string, rounds = 3): string {
  let decoded = value;
  for (let round = 0; round < rounds; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      return decoded;
    }
    if (next === decoded) {
      return decoded;
    }
    decoded = next;
  }
  return decoded;
}

/**
 * Validates a path parameter before it is interpolated into an endpoint path.
 *
 * Rejects empty values, oversized values, control characters (CRLF/NUL), path
 * traversal (`..`, encoded dots, backslashes) at every decoding layer.
 */
export function assertSafePathParam(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Path parameter "${name}" must not be empty`);
  }
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error(`Path parameter "${name}" exceeds ${MAX_PARAM_LENGTH} characters`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Path parameter "${name}" contains control characters`);
  }
  const decoded = decodeRepeatedly(value);
  if (decoded.includes("..") || decoded.includes("\\") || CONTROL_CHARS.test(decoded)) {
    throw new Error(`Path parameter "${name}" contains a path traversal sequence`);
  }
  return value;
}

/**
 * Validates an already-built relative path: no dot segments, no control
 * characters, so a caller cannot climb out of the configured base path.
 */
export function assertSafePath(path: string): string {
  if (CONTROL_CHARS.test(path)) {
    throw new Error("Request path contains control characters");
  }
  for (const segment of decodeRepeatedly(path).split(/[/\\]/)) {
    if (segment === ".." || segment === ".") {
      throw new Error("Request path contains a path traversal sequence");
    }
  }
  return path;
}

/** Validates a header name/value pair, refusing CRLF and other injection vectors. */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name "${name.slice(0, 32)}"`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Header "${name}" contains forbidden control characters`);
  }
}

/** Validates every header of a plain header record. */
export function assertSafeHeaders(headers: Record<string, string>): void {
  for (const [name, value] of Object.entries(headers)) {
    assertSafeHeader(name, value);
  }
}

/**
 * Parses a body that may be JSON, plain text or completely empty (204/205).
 * An empty body resolves to `undefined` instead of throwing, which is what the
 * Adyen endpoints that answer with no content rely on.
 */
export function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return undefined;
  }
  try {
    return sanitizeJson(JSON.parse(text) as unknown);
  } catch {
    return text;
  }
}

/**
 * Deep-copies a JSON value while dropping prototype-polluting keys and refusing
 * payloads that are nested too deeply or hold too many nodes (a cheap guard
 * against decompression-bomb style denial of service).
 */
export function sanitizeJson(
  value: unknown,
  maxDepth: number = MAX_JSON_DEPTH,
  maxNodes: number = MAX_JSON_NODES
): unknown {
  let nodes = 0;
  const walk = (node: unknown, depth: number): unknown => {
    nodes += 1;
    if (nodes > maxNodes) {
      throw new Error("Payload contains too many values");
    }
    if (depth > maxDepth) {
      throw new Error(`Payload is nested deeper than ${maxDepth} levels`);
    }
    if (Array.isArray(node)) {
      return node.map((item) => walk(item, depth + 1));
    }
    if (node !== null && typeof node === "object") {
      const source = node as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const key of Object.keys(source)) {
        if (UNSAFE_KEYS.has(key)) {
          continue;
        }
        Object.defineProperty(out, key, {
          value: walk(source[key], depth + 1),
          enumerable: true,
          writable: true,
          configurable: true,
        });
      }
      return out;
    }
    return node;
  };
  return walk(value, 0);
}

/**
 * Parses a `Retry-After` header, which may be a number of seconds or an HTTP
 * date, into milliseconds. Returns `null` when the header is unusable.
 */
export function parseRetryAfter(value: string | null, now: number = Date.now()): number | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return seconds >= 0 ? seconds * 1000 : null;
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return null;
  }
  return Math.max(date - now, 0);
}

/** Exponential backoff with jitter, capped at {@link MAX_RETRY_DELAY_MS}. */
export function backoffDelay(attempt: number, retryAfterMs: number | null): number {
  if (retryAfterMs !== null) {
    return Math.min(retryAfterMs, MAX_RETRY_DELAY_MS);
  }
  const exponential = BASE_RETRY_DELAY_MS * 2 ** attempt;
  const jitter = Math.floor(Math.random() * BASE_RETRY_DELAY_MS);
  return Math.min(exponential + jitter, MAX_RETRY_DELAY_MS);
}

/** Abortable `setTimeout` wrapper used between retry attempts. */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted === true) {
      reject(new Error("Request aborted"));
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Request aborted"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort);
  });
}

/** Replaces the `{param}` placeholders of an OpenAPI path template. */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${name}" for ${template}`);
    }
    return encodeURIComponent(assertSafePathParam(name, value));
  });
}

/** Serializes query parameters, skipping `undefined`/`null` values. */
export function buildQuery(query?: QueryParams): string {
  if (query === undefined) {
    return "";
  }
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (UNSAFE_KEYS.has(key)) {
      throw new Error(`Query parameter "${key}" is not allowed`);
    }
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, String(item));
      }
      continue;
    }
    search.append(key, String(value));
  }
  const serialized = search.toString();
  return serialized.length === 0 ? "" : `?${serialized}`;
}
