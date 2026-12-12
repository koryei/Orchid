/**
 * Hostile-input guards shared by the Blogger SDK and MCP server.
 *
 * Every value that ends up in a URL, a header or a JSON body passes one of
 * these checks first, so injection and prototype pollution are rejected at the
 * boundary instead of being trusted downstream.
 */
import { ApiError } from "./helpers";

/** Value accepted as a path parameter. */
export type PathValue = string | number;

const MAX_DEPTH = 12;
const MAX_BODY_BYTES = 1_000_000;
const MAX_PATH_PARAM_LENGTH = 1024;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const CRLF_OR_CONTROL = /[\r\n\u0000\u000b\u000c\u2028\u2029]/;
const ENCODED_CRLF = /%0d|%0a/i;
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%00/i;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** True when `key` would rewrite an object prototype. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

/**
 * Reject CRLF, control characters and percent-encoded line breaks so a header
 * value can never smuggle a second header or split the request.
 */
export function sanitizeHeaderValue(value: string): string {
  if (CRLF_OR_CONTROL.test(value) || ENCODED_CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Reject traversal, absolute paths, encoded separators, control characters and
 * over-long values before a path parameter is percent-encoded into the URL.
 */
export function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error("Path parameter too long");
  }
  if (
    raw.includes("..") ||
    raw.includes("/") ||
    raw.includes("\\") ||
    ENCODED_TRAVERSAL.test(raw) ||
    CONTROL_CHARS.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Reject keys that could pollute a prototype (`__proto__`, `constructor`,
 * `prototype`) at any depth, and guard against pathologically deep payloads.
 */
export function assertSafeStructure(value: unknown, depth = 0): void {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeStructure(item, depth + 1);
    }
    return;
  }
  for (const key of Object.keys(value)) {
    if (DANGEROUS_KEYS.has(key)) {
      throw new Error(`Unsafe object key: ${key}`);
    }
    assertSafeStructure((value as Record<string, unknown>)[key], depth + 1);
  }
}

/** Serialize a request body after rejecting prototype-pollution payloads. */
export function serializeBody(body: unknown): string {
  assertSafeStructure(body);
  const text = JSON.stringify(body);
  if (text !== undefined && text.length > MAX_BODY_BYTES) {
    throw new Error("Request body too large");
  }
  return text ?? "null";
}

/** Truncate a server-supplied string so error bodies cannot blow up logs. */
export function truncate(value: string, max = 500): string {
  return value.length > max ? `${value.slice(0, max)}[truncated]` : value;
}

/** Extract a short, non-sensitive message from an error body. */
export function describeErrorBody(body: unknown): string {
  if (typeof body === "string") {
    return truncate(body);
  }
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    const error = record["error"];
    if (error && typeof error === "object") {
      const message = (error as Record<string, unknown>)["message"];
      if (typeof message === "string") {
        return truncate(message);
      }
    }
    const message = record["message"];
    if (typeof message === "string") {
      return truncate(message);
    }
  }
  return "request failed";
}

/** Strip bearer tokens, api keys and credentials out of an error message. */
export function redactError(error: unknown): Error {
  const raw = error instanceof Error ? error.message : String(error);
  const message = raw
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]")
    .replace(/(access_token|oauth_token|api[_-]?key|key)=[^&\s]+/gi, "$1=[redacted]")
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, "[redacted]")
    .slice(0, 300);
  const safe = new Error(message);
  safe.name = error instanceof Error ? error.name : "Error";
  return safe;
}

/** Re-exported so consumers can pattern match on transport failures. */
export { ApiError };
